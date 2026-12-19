import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const COMMENT_MARKER = '<!-- travelme-ai-pr-review -->'
const DEFAULT_BASE_URL = 'https://api.openai.com/v1'
const DEFAULT_MODEL = 'gpt-4o-mini'
const DEFAULT_MAX_DIFF_CHARS = 60000
const MAX_FILE_PATCH_CHARS = 12000
const MAX_PR_FILES = 300

const IGNORED_PATH_PATTERNS = [
  /(^|\/)(pnpm-lock\.yaml|package-lock\.json|yarn\.lock)$/,
  /(^|\/)(dist|target|gen)\//,
  /\.(png|jpe?g|gif|webp|ico|bmp|svg|pdf|woff2?|ttf|eot|mp4|mov|zip|tar|gz)$/i,
]

function getEnv(name, fallback = '') {
  return (process.env[name] ?? fallback).trim()
}

function normalizeChatCompletionsUrl(baseUrl) {
  const trimmed = baseUrl.replace(/\/+$/, '')
  if (trimmed.endsWith('/chat/completions'))
    return trimmed
  return `${trimmed}/chat/completions`
}

function shouldIgnoreFile(filename) {
  return IGNORED_PATH_PATTERNS.some(pattern => pattern.test(filename))
}

async function githubRequest(path, token, options = {}) {
  const url = `https://api.github.com${path}`
  const response = await fetch(url, {
    ...options,
    headers: {
      'Accept': 'application/vnd.github+json',
      'Authorization': `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`GitHub API ${options.method ?? 'GET'} ${path} failed (${response.status}): ${text}`)
  }

  return response.json()
}

async function fetchPrFiles(repo, prNumber, token) {
  const files = []
  for (let page = 1; files.length < MAX_PR_FILES; page += 1) {
    const batch = await githubRequest(
      `/repos/${repo}/pulls/${prNumber}/files?per_page=100&page=${page}`,
      token,
    )
    if (!Array.isArray(batch) || batch.length === 0)
      break
    files.push(...batch)
    if (batch.length < 100)
      break
  }
  return files
}

function buildDiffContext(files, maxDiffChars) {
  const ignoredFiles = []
  const truncatedFiles = []
  const fileSummaries = []
  const diffSections = []
  let totalChars = 0
  let omittedByBudget = 0

  for (const file of files) {
    fileSummaries.push(`- \`${file.filename}\` (${file.status}, +${file.additions}/-${file.deletions})`)

    if (shouldIgnoreFile(file.filename)) {
      ignoredFiles.push(file.filename)
      continue
    }

    if (!file.patch)
      continue

    let patch = file.patch
    if (patch.length > MAX_FILE_PATCH_CHARS) {
      patch = `${patch.slice(0, MAX_FILE_PATCH_CHARS)}\n... [truncated single file diff]`
      truncatedFiles.push(file.filename)
    }

    const section = `### File: ${file.filename} (${file.status}, +${file.additions}/-${file.deletions})\n\`\`\`diff\n${patch}\n\`\`\``
    if (totalChars + section.length > maxDiffChars) {
      omittedByBudget += 1
      continue
    }

    diffSections.push(section)
    totalChars += section.length
  }

  return {
    fileSummaries,
    diffSections,
    ignoredFiles,
    truncatedFiles,
    omittedByBudget,
  }
}

function readProjectGuide() {
  try {
    const agentsMd = readFileSync(resolve(process.cwd(), 'AGENTS.md'), 'utf8')
    return agentsMd.slice(0, 12000)
  }
  catch {
    return ''
  }
}

function buildSystemPrompt(projectGuide) {
  const guideSection = projectGuide
    ? `\n\n以下是本仓库的 \`AGENTS.md\` 工程规范与红线，请严格对照检查：\n\n${projectGuide}`
    : ''

  return `你是 TravelMe 项目的资深代码审核工程师（Code Reviewer）。
请基于给定的 Pull Request 元信息、变更文件列表和 diff，输出高质量、克制、可执行的中文（简体）代码审核意见。

审核重点：
1. 正确性与边界条件：逻辑 Bug、空值/异常未处理、竞态条件、状态不同步、资源泄漏。
2. 安全与权限：行程路由是否校验 \`getTripRole\` / \`canEditRole\`、输入校验、SQL/XSS 风险、敏感信息泄露。
3. 架构与项目红线：
   - Schema-first（类型/Zod 是否统一在 \`packages/shared\`）
   - 数据库变更是否同步更新 \`apps/server/src/db/schema.ts\` 与 \`ensureSchema()\` 且保持幂等
   - 行程数据变更是否调用 \`collabHub.broadcast()\`
   - 原生 ESM 包（\`shared\` / \`client-core\` / \`server\`）相对导入是否带 \`.js\` 后缀
   - TypeScript 严格模式（避免 \`any\` / \`@ts-ignore\`）
   - 面向用户的文案与错误提示是否为简体中文
   - 新增环境变量或架构/路由变更是否同步更新 \`.env.example\` / \`docker-compose.yml\` / 文档
4. 忽略纯代码格式化细节（这些已由 CI 中的 ESLint 处理），不要为了凑字数提无关紧要的吹毛求疵。

请严格按以下 Markdown 结构输出：
### 总体结论
- 结论：✅ 建议合并 / ⚠️ 建议修改后合并 / 🚫 存在阻塞问题
- 摘要：1-3 句话概括本次 PR 的核心改动与风险评估。

### 阻塞问题（Must Fix）
- 列出必须修复的问题（标明 \`文件路径\`、位置/代码片段、原因与修复建议）。如果没有，直接写“无”。

### 改进建议（Suggestions）
- 列出值得优化的非阻塞建议（标明 \`文件路径\` 与具体建议）。如果没有，直接写“无”。

### 核对清单
- 简短列出本次改动涉及的重点核对项（例如是否需要 \`pnpm build:shared\`、DB 幂等、WS 广播、文档同步等）。${guideSection}`
}

function buildUserPrompt(pr, context) {
  const notes = []
  if (context.ignoredFiles.length > 0)
    notes.push(`已跳过 ${context.ignoredFiles.length} 个锁文件/构建产物/二进制资源文件。`)
  if (context.truncatedFiles.length > 0)
    notes.push(`以下文件 diff 过长已截断：${context.truncatedFiles.join(', ')}`)
  if (context.omittedByBudget > 0)
    notes.push(`因总 diff 长度限制，另有 ${context.omittedByBudget} 个文件未包含详细 diff。`)

  return [
    `## PR 信息`,
    `- 标题：${pr.title}`,
    `- 分支：\`${pr.head.ref}\` -> \`${pr.base.ref}\``,
    `- 提交：\`${pr.head.sha.slice(0, 7)}\``,
    `- 描述：\n${pr.body?.trim() || '（无描述）'}`,
    '',
    `## 变更文件列表（共 ${context.fileSummaries.length} 个）`,
    context.fileSummaries.join('\n'),
    notes.length > 0 ? `\n> 提示：${notes.join(' ')}` : '',
    '',
    `## 详细 Diff`,
    context.diffSections.join('\n\n'),
  ].filter(Boolean).join('\n')
}

async function requestAiReview({ apiKey, baseUrl, model, systemPrompt, userPrompt }) {
  const endpoint = normalizeChatCompletionsUrl(baseUrl)
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`AI API request failed (${response.status}): ${errorText}`)
  }

  const data = await response.json()
  const content = data?.choices?.[0]?.message?.content?.trim()
  if (!content)
    throw new Error(`AI API returned empty content: ${JSON.stringify(data).slice(0, 500)}`)

  return content
}

async function upsertPrComment(repo, prNumber, token, body) {
  const comments = await githubRequest(
    `/repos/${repo}/issues/${prNumber}/comments?per_page=100`,
    token,
  )

  const existing = Array.isArray(comments)
    ? comments.find(comment => typeof comment.body === 'string' && comment.body.includes(COMMENT_MARKER))
    : undefined

  if (existing) {
    await githubRequest(`/repos/${repo}/issues/comments/${existing.id}`, token, {
      method: 'PATCH',
      body: JSON.stringify({ body }),
    })
    console.log(`Updated existing AI review comment #${existing.id}`)
    return
  }

  const created = await githubRequest(`/repos/${repo}/issues/${prNumber}/comments`, token, {
    method: 'POST',
    body: JSON.stringify({ body }),
  })
  console.log(`Created AI review comment #${created.id}`)
}

async function main() {
  const apiKey = getEnv('AI_REVIEW_API_KEY')
  if (!apiKey) {
    console.log('AI_REVIEW_API_KEY is not configured (or unavailable on fork PR). Skipping AI review.')
    return
  }

  const githubToken = getEnv('GITHUB_TOKEN')
  const repo = getEnv('GITHUB_REPOSITORY')
  const prNumber = Number(getEnv('PR_NUMBER'))
  if (!githubToken || !repo || !Number.isInteger(prNumber) || prNumber <= 0)
    throw new Error('Missing required environment variables: GITHUB_TOKEN, GITHUB_REPOSITORY, PR_NUMBER')

  const baseUrl = getEnv('AI_REVIEW_BASE_URL', DEFAULT_BASE_URL)
  const model = getEnv('AI_REVIEW_MODEL', DEFAULT_MODEL)
  const maxDiffChars = Number(getEnv('AI_REVIEW_MAX_DIFF_CHARS', String(DEFAULT_MAX_DIFF_CHARS))) || DEFAULT_MAX_DIFF_CHARS

  const pr = await githubRequest(`/repos/${repo}/pulls/${prNumber}`, githubToken)
  if (pr.draft) {
    console.log(`PR #${prNumber} is a draft. Skipping AI review.`)
    return
  }

  const files = await fetchPrFiles(repo, prNumber, githubToken)
  const context = buildDiffContext(files, maxDiffChars)

  if (context.diffSections.length === 0) {
    console.log(`PR #${prNumber} has no reviewable text diff. Skipping AI review.`)
    return
  }

  const projectGuide = readProjectGuide()
  const systemPrompt = buildSystemPrompt(projectGuide)
  const userPrompt = buildUserPrompt(pr, context)

  console.log(`Requesting AI review for PR #${prNumber} (${pr.head.sha.slice(0, 7)}) using model ${model}...`)
  const reviewContent = await requestAiReview({
    apiKey,
    baseUrl,
    model,
    systemPrompt,
    userPrompt,
  })

  const shortSha = pr.head.sha.slice(0, 7)
  const commentBody = [
    COMMENT_MARKER,
    `## 🤖 AI 代码审核报告`,
    '',
    reviewContent,
    '',
    '---',
    `<sub>审核提交：\`${shortSha}\` · 模型：\`${model}\` · 回复 \`/ai-review\` 可手动重新触发审核</sub>`,
  ].join('\n')

  await upsertPrComment(repo, prNumber, githubToken, commentBody)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
