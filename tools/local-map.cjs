// Double-clicking index.html must work without an HTTP server. Only file:// loads this companion.
const fs = require('node:fs')
const root = 'assets/meihua'
const files = fs.readdirSync(root).filter((name) => /^[esw]?(?:\d\d|overview|heights)\.webp$/.test(name))
const output = fs.createWriteStream('campus-local.js')
output.write('window.campusImages={\n')
for (const name of files) {
  const data = fs.readFileSync(root + '/' + name).toString('base64')
  output.write(JSON.stringify(name.slice(0, -5)) + ':"data:image/webp;base64,' + data + '",\n')
}
output.end('};\n')
