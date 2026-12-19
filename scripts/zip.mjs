import { createWriteStream, readFileSync } from "fs"
import { resolve, dirname } from "path"
import { fileURLToPath } from "url"
import { ZipArchive } from "archiver"

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, "..")

const { version } = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"))
const theme = JSON.parse(readFileSync(resolve(root, "komari-theme.json"), "utf8"))
if (theme.version !== version || (process.env.GITHUB_REF_TYPE === "tag" && process.env.GITHUB_REF_NAME !== version)) {
  throw new Error("Theme, package and release tag must match the target Komari version.")
}

const output = createWriteStream(resolve(root, "KomariDash.zip"))
const archive = new ZipArchive({ zlib: { level: 9 } })

output.on("close", () => {
  console.log(`✅ KomariDash.zip created (${(archive.pointer() / 1024).toFixed(1)} KB)`)
})

archive.on("error", (err) => { throw err })
archive.pipe(output)

// Add komari-theme.json at root
archive.file(resolve(root, "komari-theme.json"), { name: "komari-theme.json" })

// Add preview image
archive.file(resolve(root, "preview.png"), { name: "preview.png" })

// Add dist/ directory
archive.directory(resolve(root, "dist"), "dist")

archive.finalize()
