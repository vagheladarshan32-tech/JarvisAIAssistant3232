import json, pathlib, threading, tkinter as tk
from tkinter import scrolledtext
from urllib.request import Request, urlopen

MODEL = "qwen2.5:1.5b"
STORE = pathlib.Path.home() / ".jarvis_ai_history.json"
try:
    history = json.loads(STORE.read_text(encoding="utf-8"))
except (OSError, ValueError):
    history = []
root = tk.Tk()
root.title("JARVIS AI - Local")
root.geometry("760x560")
chat = scrolledtext.ScrolledText(root, wrap="word", font=("Nirmala UI", 12))
chat.pack(fill="both", expand=True)
def show(role, content):
    chat.insert("end", role + ": " + content + "\n\n")
    chat.see("end")
for msg in history:
    show(msg["role"], msg["content"])
entry = tk.Entry(root, font=("Nirmala UI", 14))
entry.pack(fill="x")
def finish(reply, success):
    if success:
        history.append({"role":"assistant","content":reply})
        try:
            STORE.write_text(json.dumps(history, ensure_ascii=False), encoding="utf-8")
        except OSError:
            show("System", "Could not save history.")
    else:
        history.pop()
    show("JARVIS", reply)
    button.config(state="normal")
def send(event=None):
    if str(button["state"]) == "disabled":
        return
    prompt = entry.get().strip()
    if not prompt:
        return
    entry.delete(0,"end")
    show("You", prompt)
    history.append({"role":"user","content":prompt})
    button.config(state="disabled")
    def work():
        try:
            payload = {"model":MODEL,"stream":False,"messages":[{"role":"system","content":"You are JARVIS. Reply in the user's language. Be helpful and accurate."}]+history[-20:]}
            req = Request("http://127.0.0.1:11434/api/chat",data=json.dumps(payload).encode(),headers={"Content-Type":"application/json"})
            with urlopen(req, timeout=180) as response:
                reply = json.load(response)["message"]["content"]
            root.after(0, finish, reply, True)
        except Exception as exc:
            root.after(0, finish, "Check Ollama and model installation: "+str(exc), False)
    threading.Thread(target=work, daemon=True).start()
button = tk.Button(root,text="Send",command=send)
button.pack(fill="x")
entry.bind("<Return>",send)
root.mainloop()
