# 사이트 섬네일 원본

`public/images/sites/` 섬네일 가운데 코드로 그린 것의 SVG 원본을 둔다. 지금은 AI 안전 뉴스(`news.svg`) 하나다. 나머지 섬네일은 원본이 레포에 없다.

SVG를 고친 뒤 960×536 webp로 다시 뽑는다. 글자는 Avenir Next를 쓰므로 macOS에서 뽑는다.

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars \
  --window-size=960,536 --screenshot=/tmp/news.png "file://$PWD/scripts/site-thumbnails/news.svg"
python3 -c "from PIL import Image; Image.open('/tmp/news.png').convert('RGB').resize((960, 536)).save('public/images/sites/news.webp', quality=88)"
```
