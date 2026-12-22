import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';

import { type MyScene, settingsStore } from './kitchen';
import { dropFile, keepFile, pickFile, sceneUri } from './sceneFiles';
import { newId } from './store';

export const BUILT_IN = [
  { id: 'pixel', title: 'Пиксельная кухня', source: require('../../assets/kitchen-pixel.gif') as number },
  { id: 'cozy', title: 'Уютная кухня', source: require('../../assets/kitchen-cozy.gif') as number },
  { id: 'palette', title: 'В цвет палитры', source: null },
];

const MAX_BYTES = 30 * 1024 * 1024;

export class SceneError extends Error {}

export const selectScene = (scene: string) => settingsStore.set((s) => ({ ...s, scene }));

/** Открывает галерею или файлы и сохраняет выбранную гифку. false, если человек передумал. */
export async function addScene(from: 'gallery' | 'files'): Promise<boolean> {
  let uri: string | null;
  if (from === 'files') uri = await pickFile();
  else {
    // quality 1 отдаёт исходный файл: при сжатии от гифки остался бы один кадр.
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 1 });
    uri = picked.canceled ? null : picked.assets[0].uri;
  }
  if (!uri) return false;

  const id = newId();
  const { file, size } = await keepFile(uri, id);
  try {
    if (size > MAX_BYTES) throw new SceneError('Файл больше 30 МБ. Выберите гифку поменьше.');
    // Заодно проверяем, что файл действительно открывается как картинка.
    const image = await Image.loadAsync({ uri: sceneUri(file) }, { maxWidth: 640 });
    const scene: MyScene = { id, file, ratio: image.width / image.height || 16 / 9 };
    image.release();
    settingsStore.set((s) => ({ ...s, scene: id, scenes: [...s.scenes, scene] }));
    return true;
  } catch (error) {
    dropFile(file);
    throw error;
  }
}

export function removeScene(id: string) {
  const scene = settingsStore.get().scenes.find((s) => s.id === id);
  settingsStore.set((s) => ({
    ...s,
    scene: s.scene === id ? 'pixel' : s.scene,
    scenes: s.scenes.filter((other) => other.id !== id),
  }));
  if (scene) dropFile(scene.file);
}
