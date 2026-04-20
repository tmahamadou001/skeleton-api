# Audit Log System

## Vue d'ensemble

Le système d'audit log enregistre automatiquement toutes les actions sensibles dans l'application. Chaque événement est stocké dans la table `audit_logs` de Supabase avec :

- **Qui** a fait l'action (user_id)
- **Quoi** a été fait (action)
- **Quand** (timestamp)
- **Où** (IP address)
- **Résultat** (success/failure)
- **Contexte** (metadata JSON)

## Configuration de la base de données

### 1. Créer la table

Exécutez la migration SQL dans votre projet Supabase :

```bash
# Via Supabase CLI
supabase db push

# Ou manuellement dans le SQL Editor de Supabase
# Copiez le contenu de supabase/migrations/001_audit_logs.sql
```

### 2. Vérifier les permissions

La table utilise Row Level Security (RLS) :
- ✅ **Service role** (backend) peut INSERT (via `supabaseAdmin`)
- ✅ **Admins** peuvent SELECT (lire les logs)
- ❌ **Users normaux** ne peuvent rien faire

## Utilisation dans le code

### Méthode 1 : Helpers manuels (recommandé pour les handlers)

```typescript
import { logSuccess, logFailure } from '../../utils/audit'

// Dans un handler
export async function deleteUser(req: AuthenticatedRequest, res: Response) {
  const { id } = req.params

  const { error } = await supabaseAdmin
    .from('users')
    .delete()
    .eq('id', id)

  if (error) {
    await logFailure('user.delete', req, error.message, {
      userId: req.user.id,
      resourceType: 'user',
      resourceId: id,
    })
    return ApiErrors.internal(res)
  }

  await logSuccess('user.delete', req, {
    userId: req.user.id,
    resourceType: 'user',
    resourceId: id,
    metadata: { deleted_by: req.user.email },
  })

  noContent(res)
}
```

### Méthode 2 : Middleware automatique

```typescript
import { auditLog } from '../../middlewares/audit'

// Sur une route
router.delete(
  '/users/:id',
  requireAdmin,
  auditLog('user.delete', {
    resourceType: 'user',
    extractResourceId: (req) => req.params.id,
    extractMetadata: (req) => ({ deleted_by: req.user.email }),
  }),
  deleteUserHandler
)
```

Le middleware log automatiquement **après** que la réponse soit envoyée, **seulement si le status est 2xx ou 3xx**.

## Actions disponibles

Les actions sont définies dans `src/types/audit.types.ts` :

```typescript
export type AuditAction =
  | 'auth.register'
  | 'auth.login'
  | 'auth.logout'
  | 'auth.password_reset'
  | 'auth.profile_update'
  | 'user.create'
  | 'user.update'
  | 'user.delete'
  | 'resource.create'
  | 'resource.update'
  | 'resource.delete'
  | 'resource.read'
```

**Ajoutez vos propres actions** selon vos besoins.

## Exemples d'événements loggés

### Connexion réussie
```json
{
  "user_id": "abc-123",
  "action": "auth.login",
  "status": "success",
  "ip_address": "203.0.113.1",
  "user_agent": "Mozilla/5.0...",
  "metadata": { "email": "user@example.com" },
  "created_at": "2024-01-15T10:30:00Z"
}
```

### Tentative de connexion échouée
```json
{
  "user_id": null,
  "action": "auth.login",
  "status": "failure",
  "error_message": "Invalid credentials",
  "ip_address": "198.51.100.1",
  "metadata": { "email": "attacker@evil.com" },
  "created_at": "2024-01-15T10:31:00Z"
}
```

### Suppression d'une ressource
```json
{
  "user_id": "admin-456",
  "action": "resource.delete",
  "resource_type": "example",
  "resource_id": "xyz-789",
  "status": "success",
  "metadata": { "deleted_by": "admin@company.com" },
  "created_at": "2024-01-15T14:00:00Z"
}
```

## Requêtes utiles

### Voir les connexions échouées des dernières 24h
```sql
SELECT 
  created_at,
  ip_address,
  metadata->>'email' as email,
  error_message
FROM audit_logs
WHERE action = 'auth.login'
  AND status = 'failure'
  AND created_at > NOW() - INTERVAL '24 hours'
ORDER BY created_at DESC;
```

### Voir toutes les actions d'un utilisateur
```sql
SELECT 
  created_at,
  action,
  resource_type,
  resource_id,
  status
FROM audit_logs
WHERE user_id = 'abc-123'
ORDER BY created_at DESC
LIMIT 50;
```

### Détecter des IPs suspectes (plusieurs échecs)
```sql
SELECT 
  ip_address,
  COUNT(*) as failed_attempts,
  array_agg(DISTINCT metadata->>'email') as attempted_emails
FROM audit_logs
WHERE status = 'failure'
  AND created_at > NOW() - INTERVAL '1 hour'
GROUP BY ip_address
HAVING COUNT(*) > 5
ORDER BY failed_attempts DESC;
```

## Gestion des erreurs

Les audit logs **ne bloquent jamais** l'application :

```typescript
export async function writeAuditLog(entry: AuditLogEntry): Promise<void> {
  try {
    await supabaseAdmin.from('audit_logs').insert(entry)
  } catch (err) {
    // Logged but never thrown — audit failures don't break the app
    logger.error({ err, entry }, 'Audit log write exception')
  }
}
```

Si Supabase est down ou la table n'existe pas, l'erreur est loggée dans Pino mais la requête utilisateur continue normalement.

## Conformité et sécurité

### RGPD
- Les audit logs contiennent des données personnelles (email, IP)
- Ajoutez une politique de rétention (ex: supprimer après 90 jours)
- Permettez aux utilisateurs de demander leurs logs

### SOC2 / ISO 27001
- Les audit logs répondent aux exigences de traçabilité
- Seuls les admins peuvent lire les logs (RLS)
- Les logs sont immuables (pas de UPDATE/DELETE via RLS)

### Rétention automatique (optionnel)
```sql
-- Supprimer les logs de plus de 90 jours (à exécuter via cron)
DELETE FROM audit_logs
WHERE created_at < NOW() - INTERVAL '90 days';
```

## Performance

- Les `INSERT` sont asynchrones (fire-and-forget via `void`)
- Les index permettent des requêtes rapides même avec millions de lignes
- Pas d'impact sur la latence des requêtes utilisateur

## Tests

Les tests sont dans `tests/audit/audit.test.ts` :

```bash
pnpm test tests/audit
```

Les tests vérifient :
- ✅ Extraction correcte de l'IP (X-Forwarded-For, remoteAddress)
- ✅ Logging success/failure avec tous les champs
- ✅ Gestion des erreurs sans throw
- ✅ Champs optionnels (userId null pour actions anonymes)
