// api/pix.js
export default async function handler(req, res) {
  // Libera CORS caso precise testar de outro domínio
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido. Use POST.' });
  }

  try {
    const {
      nome,
      email,
      cpf,
      telefone,
      cep,
      rua,
      numero,
      bairro,
      cidade,
      uf,
      complemento,
      valor = 5.99
    } = req.body;

    // Limpa CPF e separa nome/sobrenome
    const cpfLimpo = String(cpf || '').replace(/\D/g, '');
    const partesNome = String(nome || 'Cliente').trim().split(' ');
    const firstName = partesNome[0] || 'Cliente';
    const lastName = partesNome.slice(1).join(' ') || 'LoveRain';

    const accessToken = process.env.MP_ACCESS_TOKEN;
    if (!accessToken) {
      return res.status(500).json({ error: 'MP_ACCESS_TOKEN não configurado no servidor.' });
    }

    // Chave de idempotência para evitar cobrança duplicada
    const idempotencyKey = `pedido-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    const response = await fetch('https://api.mercadopago.com/v1/payments', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': idempotencyKey
      },
      body: JSON.stringify({
        transaction_amount: Number(valor),
        description: 'Kit com 3 Corações Lip Gloss Love Rain + Frete Grátis',
        payment_method_id: 'pix',
        payer: {
          email: email || 'ofertaseutilidades@terra.com.br',
          first_name: firstName,
          last_name: lastName,
          identification: {
            type: 'CPF',
            number: cpfLimpo
          },
          address: {
            zip_code: String(cep || '').replace(/\D/g, ''),
            street_name: rua || '',
            street_number: numero || 'S/N',
            neighborhood: bairro || '',
            city: cidade || '',
            federal_unit: uf || ''
          }
        },
        additional_info: {
          payer: {
            first_name: firstName,
            last_name: lastName,
            phone: {
              number: String(telefone || '').replace(/\D/g, '')
            }
          },
          shipments: {
            receiver_address: {
              zip_code: String(cep || '').replace(/\D/g, ''),
              street_name: rua || '',
              street_number: numero || 'S/N',
              apartment: complemento || ''
            }
          }
        }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Erro Mercado Pago:', data);
      return res.status(response.status).json({
        error: 'Erro ao gerar Pix no Mercado Pago',
        detalhes: data.message || data
      });
    }

    const txData = data.point_of_interaction?.transaction_data;

    return res.status(200).json({
      id: data.id,
      status: data.status, // 'pending'
      qr_code: txData?.qr_code, // Pix Copia e Cola
      qr_code_base64: txData?.qr_code_base64, // Imagem do QR Code em base64
      ticket_url: txData?.ticket_url,
      expira_em: data.date_of_expiration
    });

  } catch (err) {
    console.error('Erro interno:', err);
    return res.status(500).json({ error: 'Erro interno no servidor.' });
  }
}
