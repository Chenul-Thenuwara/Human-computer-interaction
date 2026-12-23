/** Whether keys pressed here belong to a text box, which has its own shortcuts. */
export const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || !!target.closest("textarea, input:not([type=checkbox], [type=range], [type=color])"));
