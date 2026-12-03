export default function CaptureHoneypot() {
  return (
    <input
      name="website"
      type="text"
      autoComplete="off"
      tabIndex={-1}
      aria-hidden="true"
      hidden
    />
  );
}
