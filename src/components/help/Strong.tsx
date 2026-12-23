/** Shows the words between ** in a guide or tour text as strong. */
export function Strong({ text }: { text: string }) {
  return text.split("**").map((part, i) => (i % 2 ? <strong key={i} className="font-medium text-peach">{part}</strong> : part));
}
