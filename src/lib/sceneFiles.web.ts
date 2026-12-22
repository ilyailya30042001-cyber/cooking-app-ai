// В браузере папки приложения нет: вместо имени файла хранится сама картинка.
export const sceneUri = (file: string) => file;
export const keepFile = async (uri: string, _id: string) => ({ file: uri, size: uri.length });
export const dropFile = (_file: string) => {};
export const pickFile = async (): Promise<string | null> => null;
