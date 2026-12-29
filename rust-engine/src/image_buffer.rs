/// Validate that a flat RGBA8 buffer matches the stated dimensions.
pub fn validate(len: usize, w: u32, h: u32) -> Result<(usize, usize), String> {
    let (w, h) = (w as usize, h as usize);
    if w == 0 || h == 0 {
        return Err("image has zero size".into());
    }
    if len != w * h * 4 {
        return Err(format!("buffer length {} does not match {}x{} RGBA ({} expected)", len, w, h, w * h * 4));
    }
    Ok((w, h))
}
