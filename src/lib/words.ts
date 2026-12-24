/** "1 vote", "2 votes", "1,200 votes". */
export const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
/** A title in the middle of a text. One that asks something ends its own sentence. */
export const ended = (title: string) => (/[.?!…]$/.test(title.trim()) ? title.trim() : `${title.trim()}.`);
export const num = (n: number) => n.toLocaleString("en-US");
export const list = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
