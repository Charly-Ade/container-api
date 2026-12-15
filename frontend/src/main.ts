const list = document.querySelector<HTMLUListElement>("#list")!;
const input = document.querySelector<HTMLInputElement>("#body")!;

async function refresh() {
  const notes: { id: number; body: string }[] = await (await fetch("/api/notes")).json();
  list.replaceChildren(...notes.map((n) => Object.assign(document.createElement("li"), { textContent: n.body })));
}
document.querySelector("#f")!.addEventListener("submit", async (e) => {
  e.preventDefault();
  await fetch("/api/notes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ body: input.value }) });
  input.value = "";
  refresh();
});
refresh();
