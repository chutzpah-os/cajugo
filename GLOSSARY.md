# CajuGo

Plataforma de veículos com três produtos sobre o mesmo estoque: Catálogo (lojistas), Rede Caju (vendedores) e vitrine CajuGo (compradores), mais o programa Caju Indica. Termos de produto em pt-BR; entre parênteses, o nome usado no código.

## Lojas e pessoas

**Loja** (`store`):
Revenda de veículos que assina o CajuGo; tem um catálogo próprio no endereço da loja (`/loja/{slug}`: `cajugo.vercel.app/loja/{slug}` agora, `cajugo.com.br/loja/{slug}` com domínio próprio).
_Evite_: concessionária, revenda, cliente

**Anunciante** (`store_owner` + `stores.tax_id_type`):
Nome público de quem anuncia na CajuGo: pessoa física (CPF, 1 veículo no ar por vez) ou lojista (CNPJ, sem limite), spec 020. Lojista é quem tem CNPJ. Os dois usam o mesmo painel (o que era só do lojista). Nos textos públicos, use "anunciante" e "seus veículos".

**Lojista** (`store_owner`):
Anunciante com CNPJ; assina o plano e gerencia veículos, leads e dados da loja. A pessoa física usa o mesmo painel.
_Evite_: vendedor, dealer

**Admin** (`admin`) e **Suporte** (`support`):
Equipe CajuGo; o Admin gerencia lojas, assinaturas e vitrine; o Suporte tem acesso de leitura e moderação.
_Evite_: moderador, operador

**Vendedor interno** (`sales`):
Funcionário da CajuGo que atende os interessados, qualifica e fecha a venda (spec 021). É da equipe: não acumula papel de cliente.
_Evite_: corretor, vendedor da Rede Caju

**Atendimento** (`desk`):
A fila dos interessados (leads) da equipe CajuGo, com etapas Novo → Em contato → Qualificado → Visita ou proposta → Vendido ou Perdido. **Carteira**: os anunciantes de um vendedor interno (`stores.account_manager_id`).

**Visitante**:
Qualquer pessoa navegando nos catálogos, sem conta.
_Evite_: comprador, usuário, cliente

**Usuário da loja** (`store_staff`):
Pessoa da equipe do lojista, com permissão de veículos e leads.

**Vendedor** (`seller`):
Pessoa independente da Rede Caju que divulga veículos da vitrine e ganha comissão das lojas parceiras. Não paga nada. Não use o termo para o lojista.
_Evite_: corretor, afiliado, revendedor

**Indicador** (`referrer`):
Pessoa que indica lojas no Caju Indica. Lojistas e vendedores também podem indicar.
_Evite_: afiliado, parceiro

**Conta** e **papéis**:
Uma conta (e-mail e senha) pode ter vários papéis (lojista, usuário da loja, vendedor, indicador, admin, suporte).

## Produtos e catálogos

**Catálogo** (produto):
Plano de assinatura da loja (Plano Catálogo, R$ 100/mês): catálogo próprio + vitrine + leads.


**Vitrine CajuGo** (`showcase`):
Catálogo central, na raiz do site (`cajugo.vercel.app`; depois `cajugo.com.br`), com os veículos que as lojas escolheram divulgar.
_Evite_: marketplace, catálogo geral, portal

**Página de descoberta** (`discovery page`):
Página pública da vitrine CajuGo por marca, modelo, cidade ou marca na cidade (`/carros/...`), com os veículos divulgados daquele recorte; o índice `/carros` lista todas. Só é indexada enquanto tem veículo.
_Evite_: landing de SEO, página de categoria

**Catálogo da loja** (`store catalog`):
Página pública com todos os veículos publicados de uma loja.
_Evite_: vitrine da loja, site da loja, estoque público

**Divulgar na CajuGo** (`share_on_cajugo`):
Escolha do lojista, por veículo, de mostrá-lo também na Vitrine CajuGo.
_Evite_: impulsionar, destacar, anunciar

**Ocultar** (status `hidden`):
Ação do Admin (por denúncia ou moderação) que tira o veículo da Vitrine CajuGo, da descoberta, do sitemap e dos links de vendedor, mantendo-o no Catálogo da loja; a loja recebe o motivo (Já vendido, Preço não real, Fotos de outro carro, Suspeita de golpe ou Outro). O veículo guarda a **marca de moderação**: despublicar e publicar de novo, ou desfazer a venda, o devolvem a oculto. Enquanto oculto, o lojista pode vender e excluir, não editar nem divulgar.
_Evite_: bloquear, remover, banir

**Mostrar de novo**:
Ação do Admin, na aba "Ocultados" de [14e], que devolve o veículo oculto à vitrine e limpa a marca de moderação; a loja é avisada.

**Aprovação prévia**:
Fila em que o admin revisa veículos antes de publicar, quando a regra está ligada. Ações: aprovar ou pedir ajuste.

## Rede Caju

**Rede Caju**:
Canal de vendas com vendedores independentes aprovados pela CajuGo.

**Parceria** (`partnership`):
Vínculo entre um vendedor e uma loja; só com parceria ativa o vendedor ganha comissão daquela loja.

**Comissão** (`commission`):
Valor que a loja paga ao vendedor por uma venda: % do preço ou valor fixo, definido pela loja. Paga fora da plataforma.
_Evite_: bônus, repasse

**Parceria que vale**:
Parceria ativa, com o vendedor ativo e a loja aceitando vendedores. Só ela dá "Você ganha", marca o contato com o vendedor e entra na Confirmar venda. Bloquear o vendedor ou desligar "Aceitar vendedores" suspende sem mudar a parceria.

**Status da comissão**:
A receber (`to_receive`, a loja ainda paga por fora) ou Paga (`paid`, marcado pela loja na venda ou pelo vendedor no "Recebi", 008b). O vendedor desfaz o próprio "Recebi" em até 24 h; depois, só a CajuGo corrige. "Em análise" é da fase 2.

**Taxa CajuGo**:
Percentual (1%) do valor final que a CajuGo cobra da loja por carro vendido via vendedor, lançado na fatura seguinte.
_Evite_: comissão CajuGo

**Venda** (`sale`):
Registro de um veículo vendido, com valor final e atribuição (vendedor do link, outro parceiro ou a própria loja).

**Link do vendedor**:
Link de um veículo com o código do vendedor (`?ref=`); leads vindos dele ficam marcados com o vendedor quando ele é parceiro da loja.

**Código do vendedor** (`code`):
Código pessoal gerado quando a CajuGo aprova o vendedor (ex.: `ANA10`), usado no link do vendedor; nunca muda.

**Curadoria**:
Análise do cadastro do vendedor pela CajuGo [7h]: CPF, foto do documento e antecedentes (consultados por fora) antes de aprovar.

**Status do vendedor**:
Em análise (`in_review`, aguardando a curadoria) → Ativo (`active`, gera links e ganha comissão das parceiras) ⇄ Bloqueado (`blocked`, com motivo; parcerias suspensas até desbloquear).
_Evite_: banido, suspenso

## LaudoCaju
Consulta veicular vendida pela CajuGo (spec 016): o comprador pede, paga por Pix e a equipe manda o laudo à mão. No código, `laudos` (pedido: `LaudoRequest`, tabela `laudo_requests`).

## Caju Indica

**Caju Indica**:
Programa de indicação de lojas: quem indica ganha 30% da mensalidade da loja indicada por até 3 meses. Não existe indicação de vendedor.

**Indicação** (`referral`):
Vínculo entre quem indicou e a loja indicada, criado pelo código ou link.

**Código de indicação** (`referral_code`):
Código pessoal de quem indica (ex.: `RICARDO10`), criado com a conta, e o link `/i/{codigo}` que leva ao cadastro da loja com o código aplicado. Usar o próprio código (mesmo e-mail, celular, CPF ou CNPJ) é autoindicação e não vale.

**Indicação não válida** (`rejected`):
Indicação descartada por autoindicação (mesmo e-mail, celular, CPF ou CNPJ de quem indicou); nunca gera recompensa. Só o admin vê o motivo.

**Recompensa** (`referral_rewards`):
Valor gerado por uma mensalidade paga da loja indicada (30% das regras), uma por fatura, nas primeiras mensalidades dela (3 nas regras). Vira **crédito** na fatura de quem indicou se ele tem loja, ou **saldo** para vendedor e indicador (resgatado por Pix na 010b).

**Status da indicação** (mostrado): Cadastrada (ainda não rendeu), Ativa, Pausada (a loja indicada está em atraso ou suspensa), Encerrada (rendeu todas) e Não válida. Pausada, Cadastrada e Encerrada são calculadas, não guardadas.

**Crédito** (`billing_credits`):
Valor a favor da loja, abatido na próxima fatura: recompensa do Caju Indica, sobra de um pagamento maior que a fatura ou taxa CajuGo de venda desfeita depois da fatura paga. A fatura nunca fica negativa; o que passar fica para a seguinte.

**Saldo** e **Resgate** (`payout`):
Recompensa de vendedor ou indicador acumulada; resgatada por Pix a partir de R$ 50, paga pelo admin.

**Campanha**:
Link de indicação do admin, sem recompensa, para medir origem de cadastros.

## Veículos

**Veículo** (`vehicle`):
Carro cadastrado por uma loja, com fotos, ficha, preço e status.
_Evite_: anúncio, listing, carro (no código)

**Status do veículo**:
`rascunho` (`draft`), `pendente de aprovação` (`pending_approval`), `publicado` (`published`), `oculto` (`hidden`), `vendido` (`sold`), `excluído` (`deleted`).
_Evite_: ativo, pausado, inativo

**Histórico do veículo** (`vehicle_history`):
Registro de mudanças de um campo do veículo publicado (antes, depois, quem, quando); a primeira é o preço, base do selo "Baixou R$ X" da vitrine.

**Referência FIPE** (`fipe_price_cents`):
Preço da tabela FIPE para a versão e o ano do veículo, no mês de referência; mostrado ao lojista como "N% abaixo/acima". Vem de uma cópia guardada pela CajuGo (ADR 0012).

**Relevância** (`rank_score`):
Ordem padrão da vitrine: dia da publicação somado a até 7 pontos de anúncio completo (6 fotos ou mais, descrição, itens).

**Final de placa** (`plate_end`):
Último dígito da placa, o único dado da placa que aparece em público.

**Parcela estimada**:
Valor mensal calculado com entrada, prazo e taxa configurados pelo Admin; é uma estimativa, não uma simulação de banco.
_Evite_: financiamento, simulação

**Simulador de parcelas**:
Tela [14b] em que o comprador troca entrada e prazo e vê parcela, financiado e total, com a mesma conta da Parcela estimada; continua sendo estimativa. Só aparece quando o lojista ativou "Exibir parcela estimada". No código: `simulateInstallment`.
_Evite_: financiamento

## Contato e cobrança

**Lead** (`lead`):
Contato de um visitante com uma loja sobre um veículo, pelo formulário ou pelo WhatsApp.
_Evite_: mensagem, contato, oportunidade

**Origem do lead** (`origin`):
Por onde o visitante chegou: Vitrine CajuGo (`cajugo`) ou Catálogo da loja (`store_catalog`). "Seu catálogo" quando o visitante abriu o catálogo da loja na mesma aba, ou quando o veículo não é divulgado na CajuGo.

**Status do lead** (`status`):
Novo (`new`) → Em contato (`contacting`) → Negociando (`negotiating`) → Vendido (`sold`); Perdido (`lost`) de qualquer status aberto. O lead pelo WhatsApp já entra Em contato.

**Visualização** (`views`):
Abertura da página do veículo por um aparelho num dia; robôs não contam.

**Desempenho do anúncio**:
Bloco da edição do veículo [6e] com Visualizações, Leads e Dias no ar.

**Denúncia** (`report`):
Aviso sobre um anúncio suspeito (de qualquer pessoa, sem guardar quem denunciou, anônimo para a loja) ou sobre um vendedor (do lojista), revisado pelo admin. Status da denúncia de anúncio (`vehicle_reports`): aberta (`open`), mantida (`kept`, o admin tocou em Manter) ou oculta (`hidden`, o anúncio foi ocultado).

**Plano Catálogo** (`plan`):
O único plano do MVP: R$ 100/mês, sem fidelidade.

**Comprovante**:
Arquivo (foto ou PDF) do Pix pago, enviado pelo lojista e conferido pelo admin no extrato.

**Pagamento** (`payment`):
Envio de um comprovante para uma fatura: enviado → confirmado ou recusado (com motivo). O admin também pode registrar um pagamento sem comprovante (exceção, ex.: dinheiro).

**Valor pago** (`paid_cents`):
Quanto o lojista diz ter pago ao enviar o comprovante; o admin pode corrigir conforme o extrato, e o corrigido é o que vale (`amount_cents`). Diferente do valor esperado, que é o total da fatura.

**Documento fiscal** (`tax_id`):
CPF ou CNPJ de quem paga a loja, informado na tela de pagamento [5d]; aparece mascarado para o lojista.

**Aviso** (`notice`):
Mensagem no painel de quem recebe (ex.: comprovante confirmado ou recusado). No MVP é o único aviso automático (ADR 0007).
_Evite_: notificação (sugere envio por e-mail ou celular)

**Assinatura** (`subscription`):
Vínculo pago da loja com o Plano Catálogo; o status dela decide se a loja fica no ar.
_Evite_: contrato, mensalidade (para a assinatura em si)

**Fatura** (`invoice`):
Cobrança de um mês: mensalidade + taxas CajuGo − crédito Caju Indica.
_Evite_: boleto, conta

**Fatura mensal** (`monthly`):
Aberta pelo job 3 dias antes do vencimento, uma por mês (`period` AAAA-MM). Com atraso de mais de um mês, cada mês tem a sua; o pagamento quita da mais antiga para a mais nova, e só fatura inteira.

**Em atraso** (`past_due`) e **Suspensa** (`suspended`):
Em atraso: a fatura venceu sem pagamento confirmado; a loja continua no ar. Suspensa: passou a tolerância das regras (ou o admin suspendeu); catálogo e veículos saem do ar para o público, o painel continua aberto. Volta a ativa quando todas as faturas vencidas são pagas.

**Cancelamento agendado** (`cancel_scheduled`):
O lojista cancelou a assinatura [12h]; a loja fica no ar e editável até o fim do período pago (`active_until`) e pode **desfazer** até lá. Nenhuma fatura nova é aberta.
_Evite_: cancelamento pendente

**Cancelada** (`canceled`) e **Arquivada** (`archived`):
Cancelada: o período pago acabou (ou a loja cancelou em atraso ou suspensa); sai do ar, o painel abre só a Conta e dá para **reassinar**. Arquivada: passou a retenção das regras; os dados pessoais, os veículos e as fotos foram apagados, ficam só o nome, as faturas e os pagamentos.
_Evite_: excluída, desativada

**Endereço provisório** (`provisorio-…`):
Endereço que a loja recebe quando não paga a 1ª mensalidade em 7 dias: o endereço escolhido fica livre para outra loja. A próxima troca em Minha loja não conta no limite de 30 dias.
_Evite_: slug temporário

**Equipe CajuGo** (`team`):
Quem trabalha na operação: contas com papel Admin (decide) ou Suporte (só vê). O admin convida (conta com senha temporária) e remove; ninguém remove a si mesmo e o último admin fica.
_Evite_: staff (que é o usuário da loja)

**Status da loja**:
`cadastrada`, `pagamento_em_analise`, `ativa`, `em_atraso`, `suspensa`, `cancelamento_agendado`, `cancelada`, `arquivada` (código: `registered`, `payment_review`, `active`, `past_due`, `suspended`, `cancel_scheduled`, `canceled`, `archived`).
_Evite_: bloqueada, inativa

**Config**:
Regras numéricas editáveis pelo admin (chave Pix, prazos, taxas, mínimos). Nada disso fica fixo no código.

**Vigência**:
Período em que um valor de regra (Config) vale: de quando o admin salvou até a próxima alteração. Cálculos (fatura, comissão, recompensa) usam o valor vigente na data do fato. No código: `valid_from`.

**Favorito** e **Alerta de busca**:
Veículo salvo pelo comprador, guardado no aparelho (sem conta no MVP); pedido "Avisar quando chegar" para uma busca sem resultado. O alerta fica **pendente** até ser **avisado** pelo admin, **cancelado** pela pessoa ou **vencido** (validade das regras); fechado, perde o nome e o celular. No código: `search_alerts`, status `pending`, `notified`, `canceled`, `expired`.

**Pedido de contato**:
Pedido público para a equipe chamar a pessoa: "Quero ser avisado" de um serviço em breve (ex.: leilão) ou "Esqueci a senha". Cai no admin em **Contatos**; fica **pendente** até ser **atendido** ou **vencer** (90 dias) e, fechado, perde nome, celular e e-mail. Nenhum número da equipe fica público. No código: `contact_requests`, `topic` `auction_waitlist`/`password_help`, status `pending`, `handled`, `expired`.

**Senha temporária**:
Senha gerada pelo Admin para o lojista entrar quando esqueceu a dele; obriga a troca no próximo login.
