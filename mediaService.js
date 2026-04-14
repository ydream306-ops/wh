import * as FileSystem from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';

// WhatsApp paths
const WHATSAPP_PATHS = [
  '/storage/emulated/0/Android/media/com.whatsapp/WhatsApp/Media/.Statuses/',
  '/storage/emulated/0/WhatsApp/Media/.Statuses/',
];

// Saved folder
const SAVED_FOLDER = FileSystem.documentDirectory + 'saved/';

// Extensions
const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
const VIDEO_EXTENSIONS = ['.mp4', '.mkv', '.avi', '.mov', '.3gp'];

// Create saved folder
export const initSavedFolder = async () => {
  try {
    const info = await FileSystem.getInfoAsync(SAVED_FOLDER);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(SAVED_FOLDER, { intermediates: true });
    }
  } catch (e) {
    console.log('Folder error:', e);
  }
};

// Check types
const isImage = (name) =>
  IMAGE_EXTENSIONS.some(ext => name.toLowerCase().endsWith(ext));

const isVideo = (name) =>
  VIDEO_EXTENSIONS.some(ext => name.toLowerCase().endsWith(ext));

// Scan WhatsApp statuses
export const scanWhatsAppStatuses = async () => {
  const mediaItems = [];

  try {
    const { status } = await MediaLibrary.requestPermissionsAsync();
    if (status !== 'granted') return [];

    for (const path of WHATSAPP_PATHS) {
      try {
        const folder = await FileSystem.getInfoAsync(path);

        if (folder.exists && folder.isDirectory) {
          const files = await FileSystem.readDirectoryAsync(path);

          for (const file of files) {
            if (file.startsWith('.')) continue;

            const fileUri = path + file;
            const info = await FileSystem.getInfoAsync(fileUri);

            if (!info.exists || info.isDirectory) continue;

            let type = null;
            if (isImage(file)) type = 'image';
            else if (isVideo(file)) type = 'video';

            if (type) {
              mediaItems.push({
                uri: fileUri,
                name: file,
                type,
                size: info.size || 0,
                modifiedTime: info.modificationTime || Date.now(),
              });
            }
          }

          if (mediaItems.length > 0) break;
        }
      } catch (e) {
        console.log('Path error:', path);
      }
    }

    return mediaItems.sort((a, b) => b.modifiedTime - a.modifiedTime);
  } catch (e) {
    console.log('Scan error:', e);
    return [];
  }
};

// Save to gallery
export const saveMediaToGallery = async (item) => {
  try {
    const { status } = await MediaLibrary.requestPermissionsAsync();
    if (status !== 'granted') return false;

    await initSavedFolder();

    const newName = Date.now() + '_' + item.name;
    const newPath = SAVED_FOLDER + newName;

    await FileSystem.copyAsync({
      from: item.uri,
      to: newPath,
    });

    const asset = await MediaLibrary.createAssetAsync(newPath);

    let album = await MediaLibrary.getAlbumAsync('Status Saver');
    if (!album) {
      await MediaLibrary.createAlbumAsync('Status Saver', asset, false);
    } else {
      await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
    }

    return true;
  } catch (e) {
    console.log('Save error:', e);
    return false;
  }
};

// Get saved media
export const getSavedMedia = async () => {
  try {
    await initSavedFolder();

    const files = await FileSystem.readDirectoryAsync(SAVED_FOLDER);
    const data = [];

    for (const file of files) {
      const uri = SAVED_FOLDER + file;
      const info = await FileSystem.getInfoAsync(uri);

      if (!info.exists || info.isDirectory) continue;

      let type = null;
      if (isImage(file)) type = 'image';
      else if (isVideo(file)) type = 'video';

      if (type) {
        data.push({
          uri,
          name: file,
          type,
          size: info.size || 0,
          modifiedTime: info.modificationTime || Date.now(),
        });
      }
    }

    return data.sort((a, b) => b.modifiedTime - a.modifiedTime);
  } catch (e) {
    console.log('Get error:', e);
    return [];
  }
};

// Delete media
export const deleteSavedMedia = async (item) => {
  try {
    await FileSystem.deleteAsync(item.uri, { idempotent: true });
    return true;
  } catch (e) {
    console.log('Delete error:', e);
    return false;
  }
};

// Format size
export const formatFileSize = (bytes) => {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return (bytes / Math.pow(k, i)).toFixed(2) + ' ' + sizes[i];
};