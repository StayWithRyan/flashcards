// Lightweight renderer for the plain-text notes users type: consecutive lines starting
// with "- " or "* " become a bullet list, everything else becomes a paragraph. No markdown
// library — just enough structure so hint/full-note text reads well.

export function renderBulletText(text: string) {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let currentList: string[] = [];
  let key = 0;

  const flushList = () => {
    if (currentList.length > 0) {
      blocks.push(
        <ul key={`ul-${key++}`}>
          {currentList.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      );
      currentList = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith('- ') || line.startsWith('* ')) {
      currentList.push(line.slice(2));
    } else if (line.length > 0) {
      flushList();
      blocks.push(<p key={`p-${key++}`}>{line}</p>);
    }
  }
  flushList();

  return <>{blocks}</>;
}
