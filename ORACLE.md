# Запуск на Oracle Cloud Free (бесплатно)

## 1. Перевести аккаунт на Pay As You Go (защита от отключения)
Меню ☰ → **Billing & Cost Management** → **Upgrade and Manage Payment** → **Upgrade to Pay As You Go**.
Oracle временно заблокирует на карте небольшую сумму для проверки и вернёт её. Пока вы в бесплатных лимитах (сервер Ampere до 4 ядер / 24 ГБ, диск до 200 ГБ), платить ничего не нужно.
Подтверждение может занять до суток — сервер можно создавать параллельно.

## 2. Создать SSH-ключ на компьютере
PowerShell (Windows) или Терминал (Mac):
```
ssh-keygen -t ed25519
```
На все вопросы — Enter. Показать публичный ключ:
- Windows: `type $env:USERPROFILE\.ssh\id_ed25519.pub`
- Mac: `cat ~/.ssh/id_ed25519.pub`

Скопируйте всю строку (начинается с `ssh-ed25519`).

## 3. Создать сервер
Меню ☰ → **Compute** → **Instances** → **Create instance**.
- **Name**: `darul-arqam`
- **Image and shape** → **Edit**:
  - **Change image** → **Ubuntu** → **Canonical Ubuntu 24.04** (не Minimal) → Select
  - **Change shape** → **Ampere** → **VM.Standard.A1.Flex** → OCPU **4**, Memory **24 GB** → Select
- **Networking**: Create new virtual cloud network, **Create new public subnet**, **Assign a public IPv4 address — Yes**
- **Add SSH keys** → **Paste public keys** → вставьте строку из шага 2
- **Boot volume**: по умолчанию (50 ГБ) — достаточно
- **Create**

Если пишет **Out of capacity**: в разделе Placement выберите другой Availability Domain (AD-2, AD-3) или попробуйте через несколько часов. Можно временно взять 2 OCPU / 12 ГБ — тоже хватит.

Когда статус станет **Running**, скопируйте **Public IP address**.

## 4. Открыть порты 80 и 443
На странице сервера: **Primary VNIC → Subnet** (ссылка) → **Security** (или Security Lists) → **Default Security List** → **Add Ingress Rules**:
- Source CIDR: `0.0.0.0/0`
- IP Protocol: **TCP**
- Destination Port Range: `80,443`
- **Add Ingress Rules**

## 5. Подключиться
```
ssh ubuntu@ВАШ_IP
```
(пользователь именно `ubuntu`, пароля нет — работает ключ из шага 2). На вопрос — `yes`.

## 6. Дальше — как в README, шаги 5–8
```
sudo apt-get update && sudo apt-get install -y git
sudo git config --global credential.helper store
sudo git clone https://github.com/ВАШ_ЛОГИН/darul-arqam-platform.git /opt/darul-arqam
cd /opt/darul-arqam
sudo bash scripts/install.sh
```
На вопрос о домене, если домена нет, впишите IP через дефисы + `.sslip.io`, например для IP `129.151.10.20`:
```
129-151-10-20.sslip.io
```
Сайт будет: `https://129-151-10-20.sslip.io`. Файрвол Oracle внутри сервера `install.sh` откроет сам.

Проверка: `sudo bash scripts/check.sh`.
