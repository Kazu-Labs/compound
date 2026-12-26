// Load the local search index without enabling inline scripts in imported Markdown.
const fetchData = fetch(new URL("contentIndex.json", document.currentScript.src)).then((response) =>
  response.json(),
)
