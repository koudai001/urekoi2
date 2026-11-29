import * as ImagePicker from "expo-image-picker";
import { Alert } from "react-native";

// 「写真を撮る」か「アルバムから選ぶ」かを聞き、選ばれた写真を返す。やめたら undefined
export function pickImage(): Promise<ImagePicker.ImagePickerAsset | undefined> {
  return new Promise((resolve) => {
    Alert.alert(
      "写真を追加",
      undefined,
      [
        { text: "写真を撮る", onPress: () => takePhoto().then(resolve) },
        {
          text: "アルバムから選ぶ",
          onPress: () => chooseFromLibrary().then(resolve),
        },
        {
          text: "キャンセル",
          style: "cancel",
          onPress: () => resolve(undefined),
        },
      ],
      // Android で外側を押して閉じたとき
      { cancelable: true, onDismiss: () => resolve(undefined) },
    );
  });
}

// カメラで撮る。カメラは許可が要るので、先に求める
async function takePhoto() {
  const { granted } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) {
    Alert.alert(
      "カメラを使えません",
      "設定アプリで、カメラの使用を許可してください",
    );
    return undefined;
  }
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ["images"],
  });
  return result.canceled ? undefined : result.assets[0];
}

// アルバムから1枚選ぶ（許可は要らない）
async function chooseFromLibrary() {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
  });
  return result.canceled ? undefined : result.assets[0];
}
