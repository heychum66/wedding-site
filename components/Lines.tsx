/** Text with deliberate line breaks ("\n"): each line is one thought and never wraps on its own. */
export default function Lines({ text }: { text: string }) {
  return text.split("\n").map((line, i) => (
    <span className="line" key={i}>
      {line}
    </span>
  ));
}
