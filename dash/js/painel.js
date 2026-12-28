const rotulos = {
  developer: 'Desenvolvedor',
  staff: 'Staff',
  verified: 'Verificado',
  contributor: 'Contribuidor',
  partner: 'Parceiro',
  active: 'Conversador',
  otobank: 'Otobank'
};
const azuis = ['developer', 'staff', 'verified'];
const acao = (label, onclick, tipo = 'line') =>
  el('button', { type: 'button', class: 'btn btn--small btn--' + tipo, onclick }, label);

function aguardarRoblox(botao, mensagem) {
  const giro = icon('refresh');
  botao.disabled = true;
  botao.setAttribute('aria-busy', 'true');
  mount(botao, giro, mensagem);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    giro.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], {
      duration: 900,
      iterations: Infinity
    });
}

function chaveStudio(token) {
  const aviso = el(
    'p',
    { role: 'status' },
    'O Studio vai acessar o chat Global real. Os servidores conectados verão suas mensagens, nome de exibição, usuário e avatar. Gerar outra chave encerra a sessão anterior.'
  );
  const campo = el('input', {
    class: 'inp',
    'aria-label': 'Chave do Studio',
    readonly: true,
    autocomplete: 'off',
    spellcheck: 'false'
  });
  const fechar = () => pop.close();
  const gerar = acao('Gerar chave', solicitar, 'fill');
  const acoes = flex('acoes', gerar, acao('Cancelar', fechar));
  let prazo;
  function limpar() {
    clearTimeout(prazo);
    campo.value = '';
    campo.remove();
    window.removeEventListener('pagehide', sair);
    window.removeEventListener('popstate', sair);
  }
  function sair() {
    if (pop.contains(aviso)) fechar();
    limpar();
  }
  function visivel() {
    return isCurrent(token) && pop.open && pop.contains(aviso);
  }
  async function copiar() {
    try {
      await navigator.clipboard.writeText(campo.value);
      if (visivel() && campo.value) aviso.textContent = 'Chave copiada. Cole no app Global da ilha. Não compartilhe.';
    } catch {
      if (!visivel() || !campo.value) return;
      campo.select();
      aviso.textContent = 'Copie a chave selecionada e cole no app Global da ilha.';
    }
  }
  async function solicitar() {
    if (!visivel() || gerar.disabled) return;
    aguardarRoblox(gerar, 'Gerando…');
    try {
      const { chave } = await apiRequest('/dash/perfil/ilha', { method: 'POST', body: {} });
      if (!visivel()) return;
      if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(chave)) throw new Error();
      campo.value = chave;
      aviso.textContent = 'Cole no app Global da ilha. A chave é confidencial, de uso único e vale por 3 minutos.';
      aviso.after(campo);
      const copia = acao('Copiar chave', copiar, 'fill');
      mount(acoes, copia, acao('Concluir', fechar));
      copia.focus();
      prazo = setTimeout(() => {
        if (visivel()) fechar();
        limpar();
      }, 180000);
    } catch (e) {
      if (!visivel()) return;
      aviso.textContent = e instanceof ApiError ? e.message : 'Não foi possível gerar a chave. Tente de novo.';
      gerar.disabled = false;
      gerar.removeAttribute('aria-busy');
      gerar.textContent = 'Gerar chave';
    }
  }
  modal('Conectar o Studio', aviso, acoes);
  pop.addEventListener('close', limpar, { once: true });
  window.addEventListener('pagehide', sair);
  window.addEventListener('popstate', sair);
}

function mover(lista, i, delta) {
  const j = i + delta;
  if (j >= 0 && j < lista.length) [lista[i], lista[j]] = [lista[j], lista[i]];
}

function setas(lista, i, desenhar, nome) {
  return [-1, 1].map((d) =>
    el(
      'button',
      {
        type: 'button',
        class: 'ordem',
        disabled: i + d < 0 || i + d >= lista.length,
        'aria-label': (d < 0 ? 'Antecipar ' : 'Adiar ') + nome,
        onclick: () => {
          mover(lista, i, d);
          desenhar();
        }
      },
      d < 0 ? '↑' : '↓'
    )
  );
}

async function pagePerfil(view, token) {
  mount(view, pageHead(page === 'conta' ? 'Minha conta' : 'Meu perfil', ''));
  const path = '/dash/perfil';
  try {
    const data = await apiRequest(path);
    if (!isCurrent(token)) return;
    const user = Session.user;
    const vinculadas = data.vinculadas || [];
    const par = data.confirmar;
    const livres = Object.keys(PLATFORM_LABEL).filter(
      (rede) => rede !== user.plataforma && !vinculadas.some((c) => c.plataforma === rede)
    );
    function iniciar(plataforma) {
      if (plataforma !== 'stoat' && user.plataforma !== 'stoat') return mudar('/iniciar', 'POST', { plataforma });
      entrarStoat(async (codigo) => {
        const resposta = await apiRequest(path + '/iniciar', { method: 'POST', body: { plataforma, codigo } });
        location.assign(resposta.url);
      });
    }
    async function mudar(rota, method, body) {
      try {
        const resposta = await apiRequest(path + rota, { method, body });
        if (resposta.url) return location.assign(resposta.url);
        state.server = null;
        toast('Perfil atualizado');
        renderRoute();
      } catch (e) {
        toast(e.message, 'error');
      }
    }
    const conta = (nome, pessoa) =>
      el(
        'div',
        { class: 'pessoa' },
        avatar(pessoa),
        el(
          'div',
          {},
          el('strong', {}, pessoa.nome),
          el(
            'p',
            { class: 'muted' },
            [nome, pessoa.username && '@' + usuarioComTag(pessoa), pessoa.id].filter(Boolean).join(' · ')
          )
        )
      );
    if (page === 'conta') {
      view.append(
        card(
          'Contas',
          'Vincule outra conta para ver os servidores dela aqui.',
          conta(PLATFORM_LABEL[user.plataforma], user),
          user.plataforma === 'stoat' && el('a', { href: '/perfil/stoat/' + user.id }, 'Ver perfil público'),
          ...vinculadas.map((c) =>
            el(
              'div',
              { class: 'linha' },
              conta(PLATFORM_LABEL[c.plataforma], c),
              acao('Desvincular', () => {
                if (confirmDialog('Desvincular ' + c.nome + ' do ' + PLATFORM_LABEL[c.plataforma] + '?'))
                  mudar('/' + c.plataforma, 'DELETE');
              })
            )
          ),
          par && conta(PLATFORM_LABEL[par.plataforma], par),
          par
            ? el(
                'div',
                { class: 'acoes' },
                acao('Confirmar vínculo', () => mudar('/vincular', 'POST', { id: par.id }), 'fill'),
                acao('Cancelar', () => mudar('/cancelar', 'DELETE'))
              )
            : el(
                'div',
                { class: 'acoes' },
                livres.map((rede) => acao('Vincular ' + PLATFORM_LABEL[rede], () => iniciar(rede)))
              )
        )
      );
      const roblox = data.roblox;
      const retorno = location.hash.match(/^#\/conta\/roblox\/(ok|erro)$/);
      if (retorno) {
        history.replaceState(history.state, '', '#/conta');
        if (retorno[1] === 'ok' && roblox) toast('Conta do Roblox vinculada.');
        else toast('Não foi possível vincular a conta do Roblox. Tente novamente.', 'error');
      }
      const titulo = roblox ? 'Desvincular Roblox' : 'Vincular Roblox';
      const botao = acao(titulo, () =>
        modal(
          titulo + '?',
          el(
            'p',
            {},
            roblox
              ? 'As badges do Global deixarão de aparecer na ilha para esta conta.'
              : 'Confira a conta na tela do Roblox. Ao autorizar, você compartilha seu nome de exibição, nome de usuário, ID e avatar com o Global para mostrar suas badges na ilha.'
          ),
          roblox && conta('Roblox', roblox),
          flex(
            'acoes',
            acao('Cancelar', () => pop.close()),
            acao(roblox ? 'Desvincular' : 'Continuar no Roblox', confirmarRoblox, roblox ? 'danger' : 'fill')
          )
        )
      );
      async function confirmarRoblox() {
        pop.close();
        if (!isCurrent(token) || botao.disabled) return;
        aguardarRoblox(botao, roblox ? 'Desvinculando…' : 'Abrindo Roblox…');
        try {
          if (roblox) {
            await apiRequest(path + '/roblox', { method: 'DELETE' });
            if (!isCurrent(token)) return;
            toast('Conta do Roblox desvinculada.');
            return renderRoute();
          }
          const { url } = await apiRequest(path + '/iniciar', { method: 'POST', body: { plataforma: 'roblox' } });
          if (!isCurrent(token)) return;
          const destino = new URL(url);
          if (destino.origin !== 'https://apis.roblox.com' || destino.pathname !== '/oauth/v1/authorize')
            throw new Error();
          location.assign(destino.href);
        } catch (e) {
          if (!isCurrent(token)) return;
          toast(e instanceof ApiError ? e.message : 'Não foi possível abrir o Roblox. Tente novamente.', 'error');
          botao.disabled = false;
          botao.removeAttribute('aria-busy');
          botao.textContent = titulo;
        }
      }
      const studio = data.studio && roblox && acao('Gerar chave do Studio', () => chaveStudio(token), 'fill');
      const ilha = card(
        'Roblox',
        roblox ? 'Conta vinculada às suas badges do Global.' : 'Mostre suas badges do Global na ilha.',
        roblox && conta('Roblox', roblox),
        flex('acoes', studio, botao)
      );
      ilha.id = 'contaRoblox';
      view.append(ilha);
      return;
    }
    const badges = new Map((data.definicoes || []).map((b) => [b.id, b]));
    const obter = (id) => badges.get(id) || { nome: rotulos[id] || id, icone: id, azul: azuis.includes(id) };
    const grupos = [true, false].map((azul) => data.badges.filter((b) => azuis.includes(b) === azul));
    const painel = el('div', { class: 'stack' });
    ordenarBadges(
      painel,
      grupos,
      obter,
      data.selectedBadge,
      (ordem, destaque) => mudar('', 'PATCH', { ordem, destaque }),
      data
    );
    view.append(
      card(
        'Minhas badges',
        'Arraste para mudar a ordem na mesma cor. Toque para destacar ou tirar o destaque.',
        painel
      )
    );
  } catch (e) {
    if (isCurrent(token)) toast(e.message, 'error');
  }
}

function editorPorDestino(token) {
  const { servidor, config, permissoes } = state.server;
  const base = `/dash/servidores/${servidor.plataforma}/${servidor.id}`;
  const seletor = el('select', { class: 'sel', onchange: mostrar });
  const campos = el('div');
  const aviso = el('div', { class: 'muted', role: 'status' });
  const painel = el(
    'details',
    { class: 'editor', open: true, hidden: !permissoes.dono },
    el('summary', {}, 'Personalizar webhook'),
    el('label', { class: 'field' }, el('span', {}, 'Destino'), seletor),
    aviso,
    campos
  );
  const bloco = card(null, null, painel);
  bloco.hidden = painel.hidden;
  const destinos = new Map();

  function adicionar(id, nome, layout, url, grupo) {
    destinos.set(id, { layout, url });
    grupo.append(el('option', { value: id, 'data-no-i18n': grupo !== seletor }, nome));
  }

  function mostrar() {
    const destino = destinos.get(seletor.value);
    if (!destino) return;
    if (!destino.editor) {
      destino.editor = camposLayout(
        destino.layout,
        async (layout) => {
          if (state.salvando || !isCurrent(token)) return;
          state.salvando = true;
          $('#saveb').disabled = true;
          painel.inert = true;
          try {
            const dados = await apiRequest(destino.url, { method: 'PATCH', body: { layout } });
            if (!isCurrent(token)) return;
            if (destino.url === base) config.layout = dados.config.layout;
            destino.layout = layout;
            destino.editor = null;
            mostrar();
            toast(destino.url === base ? 'Formato do chat global salvo' : 'Layout da ponte salvo');
          } catch (error) {
            if (isCurrent(token)) toast(error.message, 'error');
          } finally {
            painel.inert = false;
            $('#saveb').disabled = false;
            state.salvando = false;
          }
        },
        state.server.pontes?.find((p) => p.codigo === seletor.value)
      );
    }
    mount(campos, destino.editor);
  }

  if (permissoes.dono) {
    adicionar('global', 'Chat global', config.layout, base, seletor);
    mostrar();
  }

  async function carregarPontes() {
    mount(aviso, 'Carregando pontes…');
    try {
      const { pontes } = await apiRequest(base + '/pontes');
      if (!isCurrent(token)) return;
      state.server.pontes = pontes;
      const grupo = el('optgroup', { label: 'Pontes' });
      for (const ponte of pontes) {
        if (!podeEditar(ponte)) continue;
        const canal = ponte.participantes.find((p) => p.eu)?.canalNome;
        const nome = ponte.nome + (canal ? ' · #' + canal : '');
        adicionar(ponte.codigo, nome, ponte.layout, base + '/pontes/' + encodeURIComponent(ponte.codigo), grupo);
      }
      aviso.hidden = true;
      if (!grupo.children.length) return;
      seletor.append(grupo);
      bloco.hidden = painel.hidden = false;
      mostrar();
    } catch (error) {
      if (!isCurrent(token)) return;
      bloco.hidden = false;
      if (!permissoes.dono) mount(bloco, aviso);
      mount(
        aviso,
        error.message,
        acao('Tentar novamente', () => {
          if (!permissoes.dono) mount(bloco, painel);
          painel.append(aviso, campos);
          carregarPontes();
        })
      );
    }
  }
  carregarPontes();
  return bloco;
}

function editorLayout(ponte, salvar) {
  return el(
    'details',
    { class: 'editor' },
    el('summary', {}, 'Personalizar webhook'),
    camposLayout(ponte.layout, salvar, ponte)
  );
}

let redePreview;
function ordenarBadges(panel, grupos, obter, destaque, salvar, perfil) {
  const mensagem = el('small', { class: 'muted', role: 'status' });
  const fileiras = flex('badgeRows');
  const confirmar = acao('Salvar badges', () => salvar(grupos.flat(), destaque), 'fill');
  const original = JSON.stringify([grupos, destaque]);
  const contas = [Session.user, ...perfil.vinculadas];
  const seletor = flex('redesPerfil');
  const previa = flex('cartaoPerfil');
  const bloco = flex('previaPerfil', el('h3', {}, 'Prévia do g.perfil'), seletor, previa);
  let selecionada = contas.find((c) => c.plataforma === redePreview) || contas[0],
    versao = 0;
  const ampliar = btn(
    'ampliarPerfil',
    'Ampliar perfil',
    () => {
      const original = previa.querySelector('canvas');
      if (!original) return;
      const copia = original.cloneNode();
      copia.getContext('2d').drawImage(original, 0, 0);
      const tela = el(
        'dialog',
        { class: 'zoomPerfil', 'aria-label': 'Perfil ampliado' },
        flex(
          'between',
          el('strong', {}, PLATFORM_LABEL[selecionada.plataforma]),
          btn('square', 'Fechar', () => tela.close(), icon('close-line'))
        ),
        flex('rolarPerfil', copia)
      );
      tela.onclose = () => tela.remove();
      document.body.append(tela);
      tela.showModal();
    },
    'Ampliar'
  );
  bloco.append(ampliar);
  for (const pessoa of contas) {
    const rede = pessoa.plataforma;
    seletor.append(
      btn(
        'redePerfil',
        PLATFORM_LABEL[rede],
        () => {
          selecionada = pessoa;
          redePreview = rede;
          atualizarPerfil();
        },
        pic(assets[rede], 16),
        PLATFORM_LABEL[rede]
      )
    );
  }
  seletor.hidden = contas.length < 2;
  async function atualizarPerfil() {
    const atual = ++versao;
    const pessoa = selecionada,
      rede = pessoa.plataforma;
    Array.from(seletor.children).forEach((b, i) => b.setAttribute('aria-pressed', String(contas[i] === pessoa)));
    await document.fonts.ready;
    if (atual !== versao) return;
    const imagem = await renderPerfil({
      ...perfil.resumos?.[rede],
      ...pessoa,
      username: usuarioComTag(pessoa),
      displayName: pessoa.nome,
      ordem: grupos.flat(),
      badges: grupos.flat(),
      destaque,
      definicoes: perfil.definicoes
    });
    if (atual !== versao) return;
    imagem.setAttribute('role', 'img');
    imagem.setAttribute(
      'aria-label',
      pessoa.nome +
        (pessoa.username ? ' @' + usuarioComTag(pessoa) : '') +
        ' · ' +
        PLATFORM_LABEL[rede] +
        ' · ' +
        grupos
          .flat()
          .map((id) => obter(id).nome)
          .join(', ')
    );
    mount(previa, imagem);
  }
  function desenhar() {
    mount(fileiras);
    grupos.forEach((grupo, n) => {
      if (!grupo.length) return;
      const faixa = flex('faixa');
      faixa.setAttribute('aria-label', n ? 'Badges brancas' : 'Badges azuis');
      grupo.forEach((id, i) => {
        const b = obter(id);
        const item = el(
          'button',
          { class: 'movel', type: 'button', 'aria-label': b.nome, 'aria-pressed': String(id === destaque) },
          seloBadge(b, id === destaque)
        );
        item.onkeydown = (e) => {
          const passo = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!passo) return;
          e.preventDefault();
          trocar(i + passo);
          fileiras.querySelectorAll('.faixa')[n]?.children[i + passo]?.focus();
        };
        function trocar(j) {
          if (j < 0 || j >= grupo.length || i === j) return;
          grupo.splice(i, 1);
          grupo.splice(j, 0, id);
          desenhar();
          mensagem.textContent = b.nome + ' · posição ' + (j + 1);
        }
        let arrastou = false;
        item.onclick = (e) => {
          if (arrastou && e.detail) return;
          destaque = destaque === id ? null : id;
          desenhar();
          mensagem.textContent = destaque ? b.nome + ' em destaque' : 'Destaque removido';
        };
        item.onpointerdown = (e) => {
          if (!e.isPrimary || e.button !== 0) return;
          arrastou = false;
          const r = item.getBoundingClientRect(),
            x = e.clientX,
            y = e.clientY;
          let copia,
            alvo = -1;
          item.setPointerCapture(e.pointerId);
          item.onpointermove = (ev) => {
            if (!arrastou && Math.hypot(ev.clientX - x, ev.clientY - y) < 6) return;
            if (!arrastou) {
              arrastou = true;
              copia = item.cloneNode(true);
              copia.classList.add('fantasma');
              document.body.append(copia);
              item.classList.add('origem');
            }
            copia.style.left = r.left + ev.clientX - x + 'px';
            copia.style.top = r.top + ev.clientY - y + 'px';
            const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.movel');
            alvo = Array.from(faixa.children).indexOf(hit);
            Array.from(faixa.children).forEach((a, j) => a.classList.toggle('alvo', alvo === j && j !== i));
          };
          const fim = (ev) => {
            item.onpointermove = item.onpointerup = item.onpointercancel = item.onlostpointercapture = null;
            copia?.remove();
            item.classList.remove('origem');
            faixa.querySelector('.alvo')?.classList.remove('alvo');
            if (ev.type === 'pointerup' && arrastou) trocar(alvo);
          };
          item.onpointerup = item.onpointercancel = item.onlostpointercapture = fim;
        };
        faixa.append(item);
      });
      fileiras.append(faixa);
    });
    atualizarPerfil();
    confirmar.disabled = JSON.stringify([grupos, destaque]) === original;
  }
  desenhar();
  mount(panel, fileiras, flex('between badgeActions', mensagem, confirmar), bloco);
}
