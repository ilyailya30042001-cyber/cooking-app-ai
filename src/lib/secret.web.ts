// В браузере защищённого хранилища нет: ключ живёт только в памяти вкладки.
let memory: string | null = null;

export const loadApiKey = async () => memory;
export const saveApiKey = async (key: string) => {
  memory = key;
};
export const deleteApiKey = async () => {
  memory = null;
};
