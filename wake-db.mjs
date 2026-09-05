const projectRef = 'qspxwyatyyfspceveyby';
const token = process.env.SUPABASE_ACCESS_TOKEN;

async function wakeDatabase() {
  console.log(`?? Verificando status do banco para o projeto: ${projectRef}...`);

  if (!token) {
    console.log(`\n??  Para restaurar via terminal, é necessário o Personal Access Token do Supabase.`);
    console.log(`?? Link direto para acordar com 1 clique no navegador:`);
    console.log(`   https://supabase.com/dashboard/project/${projectRef}\n`);
    console.log(`Ou configure seu token e execute:`);
    console.log(`   $env:SUPABASE_ACCESS_TOKEN="seu_token"; node wake-db.mjs\n`);
    return;
  }

  try {
    console.log('?? Enviando sinal para acordar o banco...');
    const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/restore`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    const data = await res.json();
    if (res.ok) {
      console.log('? Sinal enviado com sucesso! O banco está sendo iniciado (leva de 1 a 2 minutos).');
    } else {
      console.error('? Resposta da API:', data);
    }
  } catch (err) {
    console.error('? Falha na conexão:', err.message);
  }
}

wakeDatabase();
