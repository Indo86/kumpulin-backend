import "dotenv/config";
import app from "./app.js"

const port = Number(process.env.PORT ?? 3000);

if(Number.isNaN(port)){
  throw new Error("PORT must be a valid number")
}

app.listen(port, () => {
  console.log(`Kumpulin API running on http://localhost:${port}`)
})