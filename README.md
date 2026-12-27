# Boliche da Galera

Jogo para TV e até quatro celulares, com movimento, curva e física dos pinos em 2.5D.

## Jogar pelo GitHub Pages

Abra o endereço do Pages na TV ou espelhe a tela. Escaneie o QR com o celular, toque em **Ativar movimento** e conceda a permissão. Comece a partida na TV. Segure o botão da bola, faça a braçada e solte ao final. Gire o pulso para aplicar curva. A TV oferece mira com ou sem ajuda.

O site roda no GitHub Pages com HTTPS. A sala fica na memória do navegador da TV e os controles se conectam por WebRTC. O PeerJS Cloud fornece a sinalização para encontrar os participantes. O PC não precisa ficar ligado. Os aparelhos precisam de acesso à internet e suporte a WebRTC. Algumas redes bloqueiam conexões diretas e podem impedir o pareamento. Para essas redes, configure um servidor TURN próprio na opção `iceServers` do PeerJS.

## Publicação

Em **Settings → Pages**, selecione **Deploy from a branch**, branch `main`, pasta `/docs`. A URL será https://thiagobarros01.github.io/divertir/ após a publicação.

## Desenvolvimento local

```powershell
npm.cmd ci
npm.cmd start
```

Abra http://localhost:3000 para teclado e servidor WebSocket local. Para testar a conexão WebRTC, abra http://localhost:3000/?p2p=1. Para sensores em celulares, publique no Pages para obter HTTPS confiável.

O código em `docs` é publicado diretamente. As bibliotecas de QR e PeerJS estão incluídas localmente.

## Jogos publicados

- Boliche da Galera — https://thiagobarros01.github.io/divertir/
- Motion Fight — https://thiagobarros01.github.io/divertir/motion-fight/
