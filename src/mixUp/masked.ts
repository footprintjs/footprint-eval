/** Numbers, and the names of months and days in English. `May` and `Sun` are words too, but both texts lose them alike. */
const inTime = /\d+(?:st|nd|rd|th)?|\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?|Mon(?:day)?|Tue(?:s(?:day)?)?|Wed(?:nesday)?|Thu(?:rs(?:day)?)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?|AM|PM|am|pm)\b/g;

/** Takes the numbers and dates out of a text. A text with the day in it is not another text tomorrow. */
export const masked = (text: string): { readonly text: string; readonly taken: string } => ({ text: text.replace(inTime, '…'), taken: (text.match(inTime) ?? []).join(' ') });
