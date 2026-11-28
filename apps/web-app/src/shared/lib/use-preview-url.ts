import { useEffect, useState } from "react";

// 選んだファイルを <img> で表示するための、一時的な URL を作る。ファイルが変わるか画面が消えたら解放する
export function usePreviewUrl(file: File | undefined) {
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    if (file === undefined) {
      setUrl(undefined);
      return;
    }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  return url;
}
