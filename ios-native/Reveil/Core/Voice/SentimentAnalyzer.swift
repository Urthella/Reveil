import Foundation
import NaturalLanguage

/// Wraps Apple's `NLTagger` sentiment model. The model is on-device but only
/// ships English / German / French / Italian / Spanish / Portuguese / Chinese
/// / Japanese / Korean / Arabic / Russian — **Turkish is not supported**.
///
/// For Turkish transcripts (and any other unsupported language we detect),
/// we fall back to a hand-tuned positive/negative lexicon so the demo on a
/// Turkish-speaking phone doesn't pin to mood 3/10 forever. NLTagger handles
/// the rest.
///
/// Both paths emit a Double in [-1.0, +1.0]; mapping to the 1–10 mood scale
/// is identical.
enum SentimentAnalyzer {

    private static let nlTaggerLanguages: Set<NLLanguage> = [
        .english, .german, .french, .italian, .spanish, .portuguese,
        .simplifiedChinese, .traditionalChinese, .japanese, .korean,
        .arabic, .russian,
    ]

    /// Raw sentiment score. -1 very negative … +1 very positive.
    static func score(for text: String) -> Double {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return 0 }

        let language = detectLanguage(for: trimmed)
        if language == .turkish || (language != nil && !nlTaggerLanguages.contains(language!)) {
            return turkishLexiconScore(for: trimmed)
        }
        return nlTaggerScore(for: trimmed, language: language)
    }

    /// Maps sentiment score to mood 1–10.
    /// score=-1.0 → mood 1, score=0 → mood ≈5.5, score=+1.0 → mood 10.
    static func moodScore(for text: String) -> Int {
        let s = score(for: text)
        let mood = (s + 1.0) * 4.5 + 1.0
        return Int(round(min(max(mood, 1), 10)))
    }

    /// Human-readable label for a sentiment score. Bilingual — picks EN or
    /// TR from the active LocaleStore so the Voice journal sheet matches
    /// the surrounding UI.
    static func label(for score: Double) -> String {
        let tr = LocaleStore.shared.current == "tr"
        switch score {
        case ..<(-0.5):     return tr ? "Çok olumsuz" : "Very negative"
        case -0.5..<(-0.1): return tr ? "Olumsuz"     : "Negative"
        case -0.1..<0.1:    return tr ? "Nötr"        : "Neutral"
        case 0.1..<0.5:     return tr ? "Olumlu"      : "Positive"
        default:            return tr ? "Çok olumlu"  : "Very positive"
        }
    }

    // MARK: - Internal scorers

    private static func detectLanguage(for text: String) -> NLLanguage? {
        let recognizer = NLLanguageRecognizer()
        recognizer.processString(text)
        return recognizer.dominantLanguage
    }

    /// Default Apple sentiment path — iterates every paragraph so a multi-
    /// sentence voice transcript averages instead of returning the first
    /// chunk only.
    private static func nlTaggerScore(for text: String, language: NLLanguage?) -> Double {
        let tagger = NLTagger(tagSchemes: [.sentimentScore])
        tagger.string = text
        if let language { tagger.setLanguage(language, range: text.startIndex..<text.endIndex) }

        var sum = 0.0
        var count = 0
        tagger.enumerateTags(
            in: text.startIndex..<text.endIndex,
            unit: .paragraph,
            scheme: .sentimentScore,
            options: [.omitWhitespace]
        ) { tag, _ in
            if let raw = tag?.rawValue, let value = Double(raw) {
                sum += value
                count += 1
            }
            return true
        }
        return count == 0 ? 0 : sum / Double(count)
    }

    /// Hand-tuned Turkish positive/negative word list. Tokenises the transcript
    /// (case-insensitive, strips punctuation) and computes a [-1, +1] score
    /// from the balance of positive vs negative hits. Bias toward neutral
    /// when no signal is detected so a "Bugün su içtim." log doesn't accidentally
    /// land on negative.
    private static func turkishLexiconScore(for text: String) -> Double {
        let lower = text.lowercased(with: Locale(identifier: "tr_TR"))
        let tokens = lower.split { !$0.isLetter }.map { String($0) }
        guard !tokens.isEmpty else { return 0 }

        var pos = 0
        var neg = 0
        for token in tokens {
            // Allow common suffix variation by checking word prefixes
            // ("mutluyum", "mutluyduk" both match "mutlu").
            if TurkishLexicon.positivePrefixes.contains(where: { token.hasPrefix($0) }) { pos += 1 }
            if TurkishLexicon.negativePrefixes.contains(where: { token.hasPrefix($0) }) { neg += 1 }
        }

        if pos == 0 && neg == 0 { return 0 }
        // Negators ("değil", "yok", "hiç") flip the dominant polarity rather
        // than just erasing it — "iyi değilim" must read as negative, not
        // neutral. We transfer hits from dominant side to the opposite.
        let negatorHits = tokens.filter { TurkishLexicon.negators.contains($0) }.count
        var adjustedPos = pos
        var adjustedNeg = neg
        if negatorHits > 0 {
            if pos >= neg {
                let shift = min(negatorHits, pos)
                adjustedPos -= shift
                adjustedNeg += shift
            } else {
                let shift = min(negatorHits, neg)
                adjustedNeg -= shift
                adjustedPos += shift
            }
        }
        let total = adjustedPos + adjustedNeg
        guard total > 0 else { return 0 }
        let raw = Double(adjustedPos - adjustedNeg) / Double(total)
        // Compress slightly so a 1-pos / 0-neg utterance ("güzeldi") doesn't
        // jump to +1 immediately — needs at least 2 strong words for max.
        let damping = min(1.0, Double(total) / 2.0)
        return raw * damping
    }
}

private enum TurkishLexicon {
    /// Prefix match catches common suffix variations (Turkish is agglutinative).
    static let positivePrefixes: Set<String> = [
        "iyi", "harika", "mutlu", "güzel", "başardım", "başarıl",
        "gurur", "neşel", "enerji", "sağlıkl", "motive", "keyif",
        "müthiş", "mükemmel", "süper", "şükür", "huzur", "rahatla",
        "gülümse", "sevdi", "sevdiğim", "hoş", "tamamla", "devam",
        "ilerle", "memnun", "minnettar", "tatmin", "kazandım",
        "dinlendim", "dinçim", "umutlu", "umut", "pozitif", "olumlu",
        "sakin", "huzurl", "kahkaha", "mutluluk", "neşe",
    ]

    static let negativePrefixes: Set<String> = [
        "kötü", "üzgün", "yorgun", "mutsuz", "bunaldım", "bunal",
        "bezgin", "başaramadım", "başarısız", "batma", "battım",
        "hayal kırıkl", "depresif", "korku", "endişe", "kaygı",
        "sinirli", "sinir", "kızgın", "kızdım", "yıkıldım", "yıkıl",
        "çuvalladım", "çuvalla", "ağlıyorum", "ağla", "mahvet",
        "vazgeç", "ümitsiz", "umutsuz", "kaybettim", "kayıp",
        "stres", "stresli", "panik", "tükendim", "tüken",
        "acı", "ağr", "hasta", "hastayım", "halsiz",
        "yalnız", "yalnızım", "korkuyor", "üzül", "öfke",
    ]

    /// Negators flip the nearest sentiment hit. Cheap and order-insensitive,
    /// but catches "iyi değilim" / "mutlu değilim" / "umut yok".
    static let negators: Set<String> = ["değil", "değilim", "değildi", "yok", "hiç", "asla"]
}
