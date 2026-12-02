const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// Directories to scan recursively for large images
const SCAN_DIRS = [
  'Pictures',
  'website-screenshots',
  'desktop-web-screenshots-resized',
  'stats-picture',
  'website-screenshot-for-testimonial-page',
  'website-logo',
  'prodspin-pictures',
  'article',
];

// Large images sitting directly in public/ (not scanned recursively)
const ROOT_FILES = ['navegaid-shopify-plus-team-meeting.jpg', 'NAVEbot.png'];

// Max dimensions by directory pattern
function getMaxWidth(filePath) {
  if (filePath.includes('team-photos')) return 800;
  if (filePath.includes('logo') || filePath.includes('NAVEbot')) return 512;
  if (filePath.includes('screenshots') || filePath.includes('screenshot')) return 1200;
  return 1920;
}

// Recursively find all image files in a directory
function findImages(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findImages(fullPath));
    } else {
      const ext = path.extname(entry.name).toLowerCase();
      if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
        const stats = fs.statSync(fullPath);
        if (stats.size > 500 * 1024) { // Only optimize files > 500KB
          results.push(fullPath);
        }
      }
    }
  }
  return results;
}

async function optimizeImages() {
  const cacheFile = path.join(__dirname, '..', '.optimization-cache.json');

  let cache = {};
  if (fs.existsSync(cacheFile)) {
    cache = JSON.parse(fs.readFileSync(cacheFile, 'utf-8'));
  }

  // Discover all large images across all configured directories
  const allImages = [];
  for (const dir of SCAN_DIRS) {
    const dirPath = path.join(PUBLIC_DIR, dir);
    allImages.push(...findImages(dirPath));
  }
  for (const file of ROOT_FILES) {
    const filePath = path.join(PUBLIC_DIR, file);
    if (fs.existsSync(filePath) && fs.statSync(filePath).size > 500 * 1024) {
      allImages.push(filePath);
    }
  }

  if (allImages.length === 0) {
    console.log('No images found that need optimization');
    return;
  }

  console.log(`\nFound ${allImages.length} images to optimize\n`);

  let optimizedCount = 0;
  let skippedCount = 0;

  for (const inputPath of allImages) {
    const relativePath = path.relative(PUBLIC_DIR, inputPath);
    const stats = fs.statSync(inputPath);
    const ext = path.extname(inputPath).toLowerCase();
    const lastModified = stats.mtimeMs;

    // Skip if file hasn't changed since last optimization
    if (cache[relativePath] && cache[relativePath].mtime === lastModified) {
      console.log(`Skipping ${relativePath} (already optimized)`);
      skippedCount++;
      continue;
    }

    const maxWidth = getMaxWidth(inputPath);

    console.log(`Optimizing ${relativePath}...`);

    // Keep the original path and format: src attributes, sitemaps and JSON-LD
    // all point at these exact filenames.
    const tempPath = inputPath + '.temp';

    try {
      let pipeline = sharp(inputPath)
        .rotate() // bake in EXIF orientation before metadata is stripped
        .resize(maxWidth, null, { withoutEnlargement: true });

      if (ext === '.png') {
        // Logos are flat-colour art, so palette quantisation is lossless to the eye
        pipeline = pipeline.png({
          compressionLevel: 9,
          palette: relativePath.includes('logo'),
          quality: 90,
        });
      } else if (ext === '.webp') {
        pipeline = pipeline.webp({ quality: 80 });
      } else {
        pipeline = pipeline.jpeg({ quality: 75, progressive: true, mozjpeg: true });
      }

      await pipeline.toFile(tempPath);

      const outputStats = fs.statSync(tempPath);
      const reduction = ((1 - outputStats.size / stats.size) * 100).toFixed(1);

      // Never replace with a bigger file
      if (outputStats.size >= stats.size) {
        fs.unlinkSync(tempPath);
        console.log('   [SKIP] no size gain');
        continue;
      }
      fs.renameSync(tempPath, inputPath);

      console.log(`   [OK] ${(stats.size / 1024 / 1024).toFixed(2)} MB -> ${(outputStats.size / 1024 / 1024).toFixed(2)} MB (${reduction}% reduction)`);

      cache[relativePath] = { mtime: lastModified, optimizedAt: Date.now() };
      optimizedCount++;
    } catch (error) {
      console.error(`   [ERROR] Optimizing ${relativePath}:`, error.message);
      if (fs.existsSync(tempPath)) {
        fs.unlinkSync(tempPath);
      }
    }
  }

  // Save cache
  fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 2));

  console.log(`\nSummary:`);
  console.log(`   Optimized: ${optimizedCount} images`);
  console.log(`   Skipped: ${skippedCount} images (already optimized)`);
  console.log(`   Cache saved to .optimization-cache.json\n`);
}

optimizeImages().catch(console.error);
