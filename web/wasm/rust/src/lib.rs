#![no_std]

static mut INPUT: [u8; 65536] = [0; 65536];

fn whitespace_width(bytes: &[u8], index: usize) -> usize {
    if bytes[index].is_ascii_whitespace() {
        return 1;
    }

    if matches!(bytes.get(index..index + 2), Some([0xc2, 0x85 | 0xa0])) {
        return 2;
    }

    let tail = bytes.get(index..index + 3);
    if matches!(tail, Some([0xe1, 0x9a, 0x80]))
        || matches!(tail, Some([0xe2, 0x80, 0x80..=0x8a]))
        || matches!(tail, Some([0xe2, 0x80, 0xa8..=0xa9]))
        || matches!(tail, Some([0xe2, 0x80, 0xaf]))
        || matches!(tail, Some([0xe2, 0x81, 0x9f]))
        || matches!(tail, Some([0xe3, 0x80, 0x80]))
    {
        return 3;
    }

    0
}

#[unsafe(no_mangle)]
pub extern "C" fn quant_input_ptr() -> *mut u8 {
    core::ptr::addr_of_mut!(INPUT).cast::<u8>()
}

#[unsafe(no_mangle)]
pub extern "C" fn quant_input_capacity() -> usize {
    65536
}

#[unsafe(no_mangle)]
pub unsafe extern "C" fn quant_word_count(ptr: *const u8, len: usize) -> usize {
    if ptr.is_null() || len == 0 {
        return 0;
    }

    let bytes = unsafe { core::slice::from_raw_parts(ptr, len) };
    let mut words = 0;
    let mut in_word = false;
    let mut index = 0;
    while index < bytes.len() {
        let width = whitespace_width(bytes, index);
        if width > 0 {
            in_word = false;
            index += width;
        } else if !in_word {
            words += 1;
            in_word = true;
            index += 1;
        } else {
            index += 1;
        }
    }
    words
}

#[cfg(not(test))]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo<'_>) -> ! {
    loop {}
}

#[cfg(test)]
mod tests {
    use super::quant_word_count;

    #[test]
    fn counts_words_separated_by_ascii_whitespace() {
        let text = b"  QUANT\tweb\nport  ";
        let count = unsafe { quant_word_count(text.as_ptr(), text.len()) };
        assert_eq!(count, 3);
    }

    #[test]
    fn empty_input_has_no_words() {
        assert_eq!(unsafe { quant_word_count(core::ptr::null(), 0) }, 0);
    }

    #[test]
    fn recognizes_unicode_whitespace() {
        let text = "one\u{00a0}two\u{2003}three";
        assert_eq!(unsafe { quant_word_count(text.as_ptr(), text.len()) }, 3);
    }
}
