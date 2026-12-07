# Deploying myhiptree.com (S3 + CloudFront, DNS at Namecheap)

Same architecture as qualityofthought.com. Static files only: `index.html`, `style.css`, `app.js`, `interests.json`, `favicon.svg`.
The tree is drawn in the browser (app.js) and the daily "growth path" is chosen from `interests.json` by date, so there is no server, cron job, or Lambda to run. To add paths, edit `interests.json` and re-upload.

The domain is registered at Namecheap, so only the **DNS records** differ from the qualityofthought setup.

## 1. Create the S3 bucket
1. S3 console > **Create bucket**, name e.g. `myhiptree.com`, region `us-east-1`.
2. Leave **Block all public access ON** (CloudFront will read it privately via OAC).
3. Don't enable S3 static website hosting.

## 2. Request an SSL certificate (must be in us-east-1)
1. AWS Certificate Manager (region **us-east-1**) > Request public certificate.
2. Domain names: `myhiptree.com` and `www.myhiptree.com`. Choose DNS validation.
3. ACM shows one CNAME per name. In **Namecheap > Domain List > Manage > Advanced DNS > Add New Record**, add each as type `CNAME Record`.
   - **Host:** the ACM "CNAME name" *without* the trailing `.myhiptree.com.` (Namecheap appends the domain). Example: `_abc123...` or `_abc123....www`.
   - **Value:** the ACM "CNAME value" (keep the trailing dot off if Namecheap rejects it).
4. Wait for status **Issued** (usually a few minutes).

## 3. Create the CloudFront distribution
1. CloudFront > **Create distribution**.
2. Origin domain: your S3 bucket. Origin access: **Origin access control (OAC)** > create new.
3. Viewer protocol policy: **Redirect HTTP to HTTPS**.
4. Default root object: `index.html`.
5. Alternate domain names (CNAMEs): `myhiptree.com`, `www.myhiptree.com`.
6. Custom SSL certificate: the one from step 2.
7. Create, then copy the bucket policy CloudFront offers into the bucket's **Permissions > Bucket policy**.

## 4. Upload the site
```
aws s3 sync myhiptree/ s3://myhiptree.com \
  --exclude "DEPLOY.md" --exclude ".git*" --exclude ".claude/*" --delete
```
After changing files, invalidate the cache:
```
aws cloudfront create-invalidation --distribution-id YOUR_ID --paths "/*"
```

## 5. Point Namecheap DNS at CloudFront
In **Advanced DNS** (Nameservers set to *Namecheap BasicDNS*), delete the default parking records, then add:

| Type | Host | Value |
|------|------|-------|
| `ALIAS Record` | `@` | `dxxxxxxxxxxxx.cloudfront.net.` |
| `CNAME Record` | `www` | `dxxxxxxxxxxxx.cloudfront.net.` |

Namecheap supports ALIAS at the apex, so you don't need Route 53. DNS can take a few minutes to an hour to propagate.

## Optional: auto-deploy from GitHub
Add a GitHub Actions workflow that runs the `s3 sync` and invalidation above on push to main, using an IAM role (OIDC) limited to that bucket and distribution.
