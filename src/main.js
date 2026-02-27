const app = document.getElementById('app')
app.textContent = 'Hello from main.js — version A'

if (import.meta.hot) {
  import.meta.hot.accept()
}
