export async function compressImageFile(file: File, maxDimension = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const BOTANICAL_PHOTO_PRESETS = [
  { label: 'Aloe Vera', url: '/src/assets/images/plant_aloe_vera_1795784976699.jpg' },
  { label: 'Money Plant', url: '/src/assets/images/plant_money_plant_1795784977482.jpg' },
  { label: 'Snake Plant', url: '/src/assets/images/plant_snake_plant_1795784978582.jpg' },
  { label: 'Peace Lily', url: '/src/assets/images/plant_peace_lily_1795784978158.jpg' },
  { label: 'Rose', url: '/src/assets/images/plant_rose_1795784978810.jpg' },
  { label: 'Tulsi', url: '/src/assets/images/plant_tulsi_1795784978727.jpg' },
  { label: 'Spider Plant', url: '/src/assets/images/plant_spider_plant_1795784980042.jpg' },
];
