const EN_CHARS: &[char] = &[
    'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']', 'a', 's', 'd', 'f', 'g', 'h',
    'j', 'k', 'l', ';', '\'', 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '`',
];

const RU_CHARS: &[char] = &[
    'й', 'ц', 'у', 'к', 'е', 'н', 'г', 'ш', 'щ', 'з', 'х', 'ъ', 'ф', 'ы', 'в', 'а', 'п', 'р',
    'о', 'л', 'д', 'ж', 'э', 'я', 'ч', 'с', 'м', 'и', 'т', 'ь', 'б', 'ю', 'ё',
];

fn map_char(ch: char, from: &[char], to: &[char]) -> char {
    let lower = ch.to_lowercase().next().unwrap_or(ch);
    if let Some(pos) = from.iter().position(|&c| c == lower) {
        to[pos]
    } else {
        lower
    }
}

pub fn en_to_ru(input: &str) -> String {
    input
        .chars()
        .map(|ch| map_char(ch, EN_CHARS, RU_CHARS))
        .collect()
}

pub fn ru_to_en(input: &str) -> String {
    input
        .chars()
        .map(|ch| map_char(ch, RU_CHARS, EN_CHARS))
        .collect()
}

pub fn query_variants(query: &str) -> Vec<String> {
    let base = query.trim().to_lowercase();
    if base.is_empty() {
        return vec![String::new()];
    }

    let mut variants = Vec::with_capacity(3);
    variants.push(base.clone());

    let to_en = ru_to_en(&base);
    if !variants.contains(&to_en) {
        variants.push(to_en);
    }

    let to_ru = en_to_ru(&base);
    if !variants.contains(&to_ru) {
        variants.push(to_ru);
    }

    variants
}
