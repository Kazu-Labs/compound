import { localDay } from "./discovery"

// Parse a small, predictable English vocabulary. Quoted searches bypass the parser.
export function interpret(input: string, today = localDay()) {
  let start = "",
    end = "",
    phrase = input.trim().toLowerCase()
  if (/^".+"$/.test(phrase)) return { query: phrase.slice(1, -1), start, end }
  const day = Date.parse(today)
  const offset = (days: number) => new Date(day + days * 86400000).toISOString().slice(0, 10)
  const weekday = (new Date(day).getUTCDay() + 6) % 7
  const dates =
    /\b(today|yesterday|this week|last week|this month|last month|(?:past|last) \d{1,3} days?)\b/
  phrase = phrase.replace(dates, (range) => {
    end = today
    if (range === "today") start = today
    else if (range === "yesterday") start = end = offset(-1)
    else if (range === "last week") {
      start = offset(-weekday - 7)
      end = offset(-weekday - 1)
    } else if (range === "this week") start = offset(-weekday)
    else if (range === "this month") start = today.slice(0, 8) + "01"
    else if (range === "last month") {
      end = new Date(Date.parse(today.slice(0, 8) + "01") - 86400000).toISOString().slice(0, 10)
      start = end.slice(0, 8) + "01"
    } else start = offset(1 - Math.max(1, Number(range.split(" ")[1])))
    return " "
  })
  const conversational =
    /^(?:(?:show|find|give|search)(?: me)? (?:for )?|what (?:did|have) i (?:write|learn|save|read|note)(?:d|n)? )/
  if (
    start ||
    conversational.test(phrase) ||
    /^(?:my )?(?:ideas|notes|thoughts) (?:about|on|i had|i wrote|from)\b/.test(phrase)
  ) {
    phrase = phrase
      .replace(conversational, "")
      .replace(
        /\b(?:in|from) (?:my )?(projects|notes|inbox|archive|daily|resources|areas)\b/g,
        " in:$1 ",
      )
      .replace(/^(?:all )?(?:my )?(?:ideas|notes|thoughts)\b(?: i (?:had|wrote|saved))?/, "")
      .replace(/(?:^|\s)(?:about|on|from|during|in|the|for|related to)(?=\s|$)/g, " ")
      .replace(/\?$/, "")
  }
  return { query: phrase.trim().replace(/\s+/g, " "), start, end }
}
