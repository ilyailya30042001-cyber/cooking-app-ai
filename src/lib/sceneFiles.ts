import { Directory, File, Paths } from 'expo-file-system';

// В настройках лежит только имя: полный путь к папке приложения на iOS меняется после обновления.
const folder = () => new Directory(Paths.document, 'scenes');

export const sceneUri = (file: string) => new File(folder(), file).uri;

/** Копирует выбранную картинку в папку приложения и возвращает имя файла. */
export async function keepFile(uri: string, id: string): Promise<{ file: string; size: number }> {
  folder().create({ idempotent: true, intermediates: true });
  const target = new File(folder(), id);
  await new File(uri).copy(target);
  return { file: id, size: target.size ?? 0 };
}

export function dropFile(file: string) {
  const stored = new File(folder(), file);
  if (stored.exists) stored.delete();
}

export async function pickFile(): Promise<string | null> {
  const picked = await File.pickFileAsync({ mimeTypes: 'image/*' });
  return picked.canceled ? null : picked.result.uri;
}
