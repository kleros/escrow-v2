/**
 * A transaction's title comes from terms JSON that anyone can write, so it can be any JSON value. React cannot
 * render an object, and the list view calls string methods on the title, so an object title, or a number, boolean
 * or null in the list view, unmounts the whole app.
 *
 * Returns the title when it is text; undefined when there is none (still loading, or missing), which callers show
 * as a placeholder; and "" for any other value, which shows as an empty title.
 */
export const toDisplayTitle = (title: unknown): string | undefined => {
  if (typeof title === "string") return title;
  return typeof title === "undefined" ? undefined : "";
};
