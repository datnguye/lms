/** A Google link that asks why a missed question was wrong; `imageUrl` is the picture's absolute URL, or null. */
export function askGoogleUrl(question, chosen, imageUrl) {
  const prompt = [
    `Tôi đang ôn thi lý thuyết bằng lái xe ở Việt Nam và làm sai câu này${imageUrl ? ' (hình kèm theo)' : ''}.`,
    `Câu hỏi: ${question.text}`,
    ...question.options.map((text, i) => `${i + 1}. ${text}`),
    `${chosen ? `Tôi chọn: ${chosen}` : 'Tôi bỏ trống'}. Đáp án đúng: ${question.answer}.`,
    `Giải thích vì sao đáp án đúng là đúng, vì sao các đáp án còn lại sai, dựa vào ${imageUrl ? 'hình và ' : ''}luật giao thông đường bộ Việt Nam hiện hành (nêu điều khoản), rồi cho một mẹo dễ nhớ.`,
  ].join('\n');
  const q = encodeURIComponent(prompt);
  return imageUrl ? `https://lens.google.com/uploadbyurl?url=${encodeURIComponent(imageUrl)}&q=${q}` : `https://www.google.com/search?q=${q}`;
}

/** The owner's Google Form with the module and question filled in; empty slots when not given, null when there is no form. */
export function feedbackUrl(template, moduleId = '', questionId = '') {
  return template && template.replace('{module}', encodeURIComponent(moduleId)).replace('{question}', encodeURIComponent(questionId));
}
