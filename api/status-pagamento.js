// api/status-pagamento.js
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: 'ID do pagamento não informado.' });
  }

  try {
    const accessToken = process.env.MP_ACCESS_TOKEN;
    if (!accessToken) {
      return res.status(500).json({ error: 'MP_ACCESS_TOKEN não configurado.' });
    }

    const response = await fetch(`https://api.mercadopago.com/v1/payments/${id}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      }
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({ error: 'Pagamento não encontrado.' });
    }

    return res.status(200).json({
      id: data.id,
      status: data.status, // pending | approved | rejected | cancelled
      status_detail: data.status_detail,
      date_approved: data.date_approved
    });

  } catch (err) {
    console.error('Erro ao consultar status:', err);
    return res.status(500).json({ error: 'Erro interno ao consultar pagamento.' });
  }
}
