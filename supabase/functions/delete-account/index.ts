import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'

function reply(status:number, message:string) {
  return Response.json({message}, {status, headers:corsHeaders})
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, {headers:corsHeaders})
  if (request.method !== 'POST') return reply(405,'POST required')
  const authorization = request.headers.get('Authorization')
  if (!authorization) return reply(401,'Sign in required')
  const url = Deno.env.get('SUPABASE_URL')!
  const client = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global:{headers:{Authorization:authorization}},
  })
  const {data:{user}, error} = await client.auth.getUser()
  if (error || !user) return reply(401,'Sign in required')
  const body = await request.json().catch(() => null)
  if (body?.confirm !== 'DELETE' || body?.account !== user.id) return reply(400,'Confirm this account')
  const {data:claims} = await client.auth.getClaims(authorization.replace(/^Bearer /i,''))
  const methods = claims?.claims.amr ?? []
  const recent = methods.some(method => typeof method === 'object' && method.timestamp > Date.now()/1000 - 300)
  if (!recent) return reply(403,'Sign in again before deleting your account')
  const admin = createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const bucket = admin.storage.from('receipts')
  for (;;) {
    const {data:files,error:listError} = await bucket.list(user.id,{limit:100})
    if (listError) return reply(500,'Receipt cleanup failed')
    if (!files.length) break
    const {error:removeError} = await bucket.remove(files.map(file => user.id + '/' + file.name))
    if (removeError) return reply(500,'Receipt cleanup failed')
  }
  const {error:deleteError} = await admin.auth.admin.deleteUser(user.id)
  return deleteError ? reply(500,'Could not finish account deletion') : reply(200,'Deleted')
})
