from html import escape
from html.parser import HTMLParser

INLINE = {"strong": "strong", "b": "strong", "em": "em", "i": "em", "u": "u", "s": "s", "strike": "s", "del": "s"}
BLOCKS = {"p": "p", "ul": "ul", "ol": "ol", "li": "li"}
IGNORED = {"script", "style"}


class _Cleaner(HTMLParser):
    def __init__(self, allowed: dict[str, str]):
        super().__init__(convert_charrefs=True)
        self.allowed = allowed
        self.html: list[str] = []
        self.text: list[str] = []
        self.open: list[str] = []
        self.lines = 0
        self.ignoring = False

    def handle_starttag(self, tag, attrs):
        if tag in IGNORED:
            self.ignoring = True
        elif tag in self.allowed:
            name = self.allowed[tag]
            self.lines += name in ("p", "li")
            self.open.append(name)
            self.html.append(f"<{name}>")

    def handle_endtag(self, tag):
        if tag in IGNORED:
            self.ignoring = False
            return
        name = self.allowed.get(tag)
        if name not in self.open:
            return
        while self.open:
            last = self.open.pop()
            self.html.append(f"</{last}>")
            if last == name:
                break

    def handle_data(self, data):
        if not self.ignoring:
            self.html.append(escape(data, quote=False))
            self.text.append(data)

    def finish(self) -> str:
        self.close()
        while self.open:
            self.html.append(f"</{self.open.pop()}>")
        return "".join(self.html).strip()


def clean(value: str, *, max_length: int, max_lines: int = 0) -> str:
    cleaner = _Cleaner({**INLINE, **BLOCKS} if max_lines else INLINE)
    cleaner.feed(value)
    html = cleaner.finish()
    text = "".join(cleaner.text).strip()
    if len(text) > max_length:
        raise ValueError(f"máximo de {max_length} caracteres")
    if cleaner.lines > max_lines:
        raise ValueError(f"máximo de {max_lines} linhas")
    return html if text else ""
