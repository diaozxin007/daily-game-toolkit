import { matchAnswer } from "./matching.js";
export function selectDailyQuestions(pack, count = 1, day = new Date()) {
    if (!Number.isSafeInteger(count) || count < 1 || count > pack.length)
        throw RangeError('Requested ' + count + ' questions, available ' + pack.length);
    if (!Number.isFinite(day.getTime()))
        throw RangeError('Invalid date');
    const sorted = [...pack].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    // Use Python's date ordinal for single-question compatibility.
    const ordinal = Math.floor(day.getTime() / 86400000) + 719163;
    if (count === 1)
        return [sorted[((ordinal % pack.length) + pack.length) % pack.length]];
    // Seed a partial shuffle by UTC day, independent of input order.
    let seed = ordinal;
    // Balance seven-question rounds only for a single, fully tagged pack.
    const topic = sorted[0].topic;
    const mix = count === 7 && topic !== undefined &&
        ['movies', 'soccer', 'basketball', 'baseball', 'american-football', 'geography', 'history'].includes(topic) &&
        sorted.every(q => q.topic === topic && q.kind);
    const selected = [];
    const used = new Map();
    for (let i = 0; i < (mix ? sorted.length : count); i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const j = i + Math.floor((seed / 4294967296) * (sorted.length - i));
        const tmp = sorted[i];
        sorted[i] = sorted[j];
        sorted[j] = tmp;
        if (mix) {
            const q = sorted[i];
            let kind = q.kind;
            if (topic === 'geography' && ['initial', 'ending', 'suffix', 'length', 'compound'].includes(kind))
                kind = 'spelling';
            if (kind === 'birth_year')
                continue;
            // Keep early cohorts available for specialist packs, away from the general round.
            if (kind === 'position-decade' && Number(q.answers[0].facts?.birth_year) < 1970)
                continue;
            const taken = used.get(kind) ?? 0;
            if (taken >= (['studios', 'teams', 'position-decade', 'citizenship'].includes(kind) ? 1 : 2))
                continue;
            // Prefer filmographies with several widely linked titles in a mixed round.
            if (kind === 'actors' && q.answers.filter(a => (a.visibility ?? 0) >= 60).length < 5)
                continue;
            selected.push(q);
            used.set(kind, taken + 1);
            if (selected.length === count)
                return selected;
        }
    }
    return sorted.slice(0, count);
}
export function supportsRarity(q) {
    const values = new Set(q.answers.map(a => a.rarity));
    return !values.has(null) && q.answers.every(a => Number.isFinite(a.rarity)) && values.size > 1;
}
export function createDailyGame({ pack, mode = 'rare-answer', questions = 7, timeLimit = 25, day = new Date(), ordered = false, typos = false, now = Date.now }) {
    if (!Number.isFinite(timeLimit) || timeLimit <= 0)
        throw RangeError('Invalid time limit');
    const rare = mode === 'rare-answer';
    if (ordered && (pack.length !== questions || !Number.isSafeInteger(questions) || questions < 1 || new Set(pack.map(q => q.id)).size !== questions || (rare && !pack.every(supportsRarity))))
        throw Error("Invalid ordered round");
    const round = ordered ? pack : selectDailyQuestions(rare ? pack.filter(supportsRarity) : pack, questions, day);
    let index = 0, total = 0, deadline = null;
    const remainingMs = () => deadline === null ? null : Math.max(0, deadline - now());
    function currentQuestion() {
        if (index >= round.length)
            return null;
        deadline ??= now() + timeLimit * 1000;
        const { id, question } = round[index];
        return { id, question, number: index + 1, remainingMs: remainingMs() };
    }
    function submit(id, input) {
        const q = round[index];
        if (!q || q.id !== id || deadline === null)
            throw Error('Question is not active');
        const hit = remainingMs() === 0 ? { status: 'timeout', answer: null } : matchAnswer(q, input, typos);
        if (hit.status === 'ambiguous' || hit.status === 'suggestion')
            return { status: hit.status, suggestion: hit.answer?.name, points: 0, total, finished: false };
        const answer = hit.answer;
        const points = answer ? 10 + (rare ? answer.rarity : 0) : 0;
        total += points;
        index++;
        deadline = null;
        return { status: hit.status, answer: answer?.name, source: answer?.source, rarity: answer?.rarity,
            points, total, finished: index === round.length };
    }
    return { currentQuestion, remainingMs, submit };
}
