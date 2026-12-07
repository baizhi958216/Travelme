import { App as AntdApp, ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import dayjs from 'dayjs'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import 'dayjs/locale/zh-cn'
import 'leaflet/dist/leaflet.css'
import 'virtual:uno.css'
import './styles.css'

dayjs.locale('zh-cn')

const themeConfig = {
  token: {
    colorPrimary: '#141416',
    colorInfo: '#5E92E5',
    colorSuccess: '#16A34A',
    colorWarning: '#EA580C',
    colorError: '#DC2626',
    colorBgLayout: '#F4F4F6',
    colorBgContainer: '#FFFFFF',
    colorBorderSecondary: '#E6E6EB',
    colorText: '#111111',
    colorTextSecondary: '#71717A',
    borderRadius: 14,
    borderRadiusLG: 20,
    borderRadiusSM: 10,
    fontFamily: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
  },
  components: {
    Button: {
      controlHeight: 42,
      controlHeightLG: 48,
      fontWeight: 600,
      borderRadius: 999,
      borderRadiusLG: 999,
    },
    Input: {
      controlHeight: 44,
      controlHeightLG: 48,
      borderRadius: 14,
      borderRadiusLG: 16,
    },
    Select: {
      controlHeight: 44,
      borderRadius: 14,
      optionSelectedBg: '#F0F1F4',
      optionSelectedColor: '#111111',
      optionActiveBg: '#F7F8FA',
      optionSelectedFontWeight: 600,
      optionPadding: '9px 12px',
    },
    DatePicker: {
      controlHeight: 44,
      borderRadius: 14,
      cellActiveWithRangeBg: '#ECEEF2',
      cellHoverBg: '#F4F5F7',
    },
    InputNumber: {
      controlHeight: 44,
      borderRadius: 14,
    },
  },
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider locale={zhCN} theme={themeConfig}>
      <AntdApp>
        <App />
      </AntdApp>
    </ConfigProvider>
  </StrictMode>,
)
