#import <AuthenticationServices/AuthenticationServices.h>
#import <UIKit/UIKit.h>
#import <dlfcn.h>

typedef void (*TravelMeOAuthCallback)(void *ctx, const char *url, const char *err);

@interface TravelMeOAuthContext : NSObject <ASWebAuthenticationPresentationContextProviding>
@property (nonatomic, strong) ASWebAuthenticationSession *session;
@end

@implementation TravelMeOAuthContext

- (ASPresentationAnchor)presentationAnchorForWebAuthenticationSession:(ASWebAuthenticationSession *)session {
    for (UIScene *scene in UIApplication.sharedApplication.connectedScenes) {
        if ([scene isKindOfClass:[UIWindowScene class]]) {
            UIWindowScene *windowScene = (UIWindowScene *)scene;
            for (UIWindow *window in windowScene.windows) {
                if (window.isKeyWindow) {
                    return window;
                }
            }
            if (windowScene.windows.firstObject != nil) {
                return windowScene.windows.firstObject;
            }
        }
    }
    return [[UIWindow alloc] init];
}

@end

static TravelMeOAuthContext *gActiveOAuthContext = nil;

void travelme_start_oauth_session(
    const char *url_cstr,
    const char *scheme_cstr,
    void *ctx,
    TravelMeOAuthCallback callback
) {
    NSString *urlString = url_cstr ? [NSString stringWithUTF8String:url_cstr] : @"";
    NSString *schemeString = scheme_cstr ? [NSString stringWithUTF8String:scheme_cstr] : @"travelme";

    dispatch_async(dispatch_get_main_queue(), ^{
        NSURL *url = [NSURL URLWithString:urlString];
        if (!url) {
            callback(ctx, NULL, "无效的登录地址");
            return;
        }

        dlopen("/System/Library/Frameworks/AuthenticationServices.framework/AuthenticationServices", RTLD_LAZY);
        Class sessionClass = NSClassFromString(@"ASWebAuthenticationSession");
        if (!sessionClass) {
            callback(ctx, NULL, "当前系统不支持认证会话");
            return;
        }

        if (gActiveOAuthContext && gActiveOAuthContext.session) {
            [gActiveOAuthContext.session cancel];
            gActiveOAuthContext = nil;
        }

        TravelMeOAuthContext *oauthCtx = [[TravelMeOAuthContext alloc] init];
        ASWebAuthenticationSession *session = [[sessionClass alloc]
            initWithURL:url
            callbackURLScheme:schemeString
            completionHandler:^(NSURL * _Nullable callbackURL, NSError * _Nullable error) {
                gActiveOAuthContext = nil;
                if (callbackURL) {
                    const char *result = callbackURL.absoluteString.UTF8String;
                    callback(ctx, result, NULL);
                } else if (error && error.code == ASWebAuthenticationSessionErrorCodeCanceledLogin) {
                    callback(ctx, NULL, "已取消登录");
                } else {
                    const char *msg = error ? error.localizedDescription.UTF8String : "登录失败";
                    callback(ctx, NULL, msg);
                }
            }];

        session.presentationContextProvider = oauthCtx;
        session.prefersEphemeralWebBrowserSession = NO;

        oauthCtx.session = session;
        gActiveOAuthContext = oauthCtx;

        if (![session start]) {
            gActiveOAuthContext = nil;
            callback(ctx, NULL, "无法启动系统登录会话");
        }
    });
}

void travelme_open_external_url(const char *url_cstr) {
    if (!url_cstr) {
        return;
    }
    NSString *urlString = [NSString stringWithUTF8String:url_cstr];
    dispatch_async(dispatch_get_main_queue(), ^{
        NSURL *url = [NSURL URLWithString:urlString];
        if (!url) {
            return;
        }
        [[UIApplication sharedApplication] openURL:url options:@{} completionHandler:nil];
    });
}
