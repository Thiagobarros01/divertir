# Divertir

Vitrine de jogos para TV com controles por QR Code.

## Jogar pelo GitHub Pages

Abra a vitrine na TV ou espelhe a tela. Escolha um jogo e escaneie o QR com o celular. No Boliche e no Motion Fight, aprove a permissão para jogar por movimento. Na Mesa de UNO, cada celular mostra a mão do jogador.

O site roda no GitHub Pages com HTTPS. A sala fica na memória do navegador da TV e os controles se conectam por WebRTC. O PeerJS Cloud fornece a sinalização para encontrar os participantes. O PC não precisa ficar ligado. Os aparelhos precisam de acesso à internet e suporte a WebRTC. Algumas redes bloqueiam conexões diretas e podem impedir o pareamento. Para essas redes, configure um servidor TURN próprio na opção `iceServers` do PeerJS.

## Publicação

Em **Settings → Pages**, selecione **Deploy from a branch**, branch `main`, pasta `/docs`. A URL será https://thiagobarros01.github.io/divertir/ após a publicação.

## Desenvolvimento local

```powershell
npm.cmd ci
npm.cmd start
```

Abra http://localhost:3000 para ver a vitrine. Para testar o Boliche com WebSocket local, abra http://localhost:3000/boliche/. Para testar sua conexão WebRTC, abra http://localhost:3000/boliche/?p2p=1. Para sensores em celulares, publique no Pages para obter HTTPS confiável.

O código em `docs` é publicado diretamente. As bibliotecas de QR e PeerJS estão incluídas localmente.

## Jogos publicados

- Vitrine — https://thiagobarros01.github.io/divertir/
- Boliche da Galera — https://thiagobarros01.github.io/divertir/boliche/
- Motion Fight — https://thiagobarros01.github.io/divertir/motion-fight/
- Mesa de UNO — https://thiagobarros01.github.io/divertir/uno/
- Clube do Tênis — https://thiagobarros01.github.io/divertir/tenis/
