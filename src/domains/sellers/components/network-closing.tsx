import { connection } from "next/server";
import { NETWORK_ENDS_LABEL, networkPanelOpen } from "../shutdown";

/**
 * Painel do vendedor durante o encerramento da Rede Caju (024): aviso com a data até
 * o fim (END-FR-002) e, depois, painel fechado (END-FR-003).
 */
export async function NetworkClosing({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  if (!networkPanelOpen())
    return (
      <section
        className="flex flex-col gap-2 pt-6"
        data-testid="network-closed"
      >
        <h1 className="text-[22px] font-extrabold">
          A Rede Caju foi encerrada
        </h1>
        <p className="text-sm text-text-2">
          Agora as vendas são feitas pela equipe da CajuGo. Comissões já
          confirmadas são pagas pela CajuGo; para falar sobre elas, use o
          formulário de contato.
        </p>
      </section>
    );
  return (
    <>
      <p
        role="status"
        data-testid="network-closing"
        className="mt-4 rounded-card bg-warn-soft p-3 text-sm text-warn lg:mt-0"
      >
        A Rede Caju encerra em {NETWORK_ENDS_LABEL}. Até lá, você vê o extrato e
        recebe as comissões das vendas já confirmadas. Novas vendas pelo link
        não contam mais.
      </p>
      {children}
    </>
  );
}
