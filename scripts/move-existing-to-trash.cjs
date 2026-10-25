const fs = require('fs');
const path = require('path');

const parchmentRoot = 'C:/Users/admin/Documents/Parchment';
const trashDir = path.join(parchmentRoot, '.trash');

if (!fs.existsSync(trashDir)) {
  fs.mkdirSync(trashDir, { recursive: true });
}

const spacesToClean = ['Personal', 'Education'];
let movedCount = 0;

for (const space of spacesToClean) {
  const spaceDir = path.join(parchmentRoot, space);
  if (!fs.existsSync(spaceDir)) continue;

  const entries = fs.readdirSync(spaceDir);
  for (const entry of entries) {
    const fullPath = path.join(spaceDir, entry);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      // Subdirectory like Parchment_files
      const destDir = path.join(trashDir, `${space}___${entry}`);
      console.log(`Moving directory ${fullPath} -> ${destDir}`);
      fs.renameSync(fullPath, destDir);
      movedCount++;
    } else {
      const ext = path.extname(entry);
      const name = path.basename(entry, ext);

      if (entry.endsWith('.parchment')) {
        let content = fs.readFileSync(fullPath, 'utf8');
        try {
          const parsed = JSON.parse(content);
          parsed.deletedAt = new Date().toISOString();
          content = JSON.stringify(parsed, null, 2);
        } catch (e) {
          // keep as is
        }
        const dest = path.join(trashDir, `${space}___${entry}`);
        fs.writeFileSync(dest, content, 'utf8');
        fs.unlinkSync(fullPath);
        movedCount++;
        console.log(`Moved to trash: ${space}/${entry}`);
      } else if (entry.endsWith('.parchment.bak') || entry.endsWith('.parchment.raw_backup')) {
        const dest = path.join(trashDir, `${space}___${entry}`);
        fs.renameSync(fullPath, dest);
        movedCount++;
        console.log(`Moved backup to trash: ${space}/${entry}`);
      } else {
        const dest = path.join(trashDir, `${space}___${entry}`);
        fs.renameSync(fullPath, dest);
        movedCount++;
        console.log(`Moved other file to trash: ${space}/${entry}`);
      }
    }
  }
}

// Remove empty Education folder if empty
const eduDir = path.join(parchmentRoot, 'Education');
if (fs.existsSync(eduDir) && fs.readdirSync(eduDir).length === 0) {
  fs.rmdirSync(eduDir);
  console.log('Removed empty Education directory');
}

console.log(`Finished moving ${movedCount} items to trash.`);
