fn main() {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        if let Ok(manifest_dir) = std::env::var("CARGO_MANIFEST_DIR") {
            let res_path = std::path::Path::new(&manifest_dir).join("Parchment.res");
            if res_path.exists() {
                println!("cargo:rustc-link-arg={}", res_path.display());
            }
        }
        println!("cargo:rustc-link-arg=-mwindows");
    }
}
