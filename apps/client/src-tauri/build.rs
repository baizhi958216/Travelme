fn main() {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("ios") {
        println!("cargo:rerun-if-changed=src/ios_oauth.m");
        cc::Build::new()
            .file("src/ios_oauth.m")
            .flag("-fobjc-arc")
            .compile("travelme_ios_oauth");
        println!("cargo:rustc-link-lib=framework=AuthenticationServices");
        println!("cargo:rustc-link-lib=framework=UIKit");
    }
    tauri_build::build()
}
