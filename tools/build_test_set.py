"""Writes data/uk_test_set.json: made-up UK messages used to measure Scam-Sentinel. Run: python tools/build_test_set.py

Every message is invented. Names are made up, phone numbers come from the ranges Ofcom reserves for drama,
and scam web addresses end in ".example", which can never be a real website.

Each message is "scam" or "genuine". Every second message is kept in a "held-out" half that is not looked at
while the rules are being adjusted; the published figures come from that half only.

Limits, stated on the app's About screen: the messages were written by the same author as the rules, there are
80 of them (the design asks for 200), and they have not yet been reviewed by an independent person.
"""
import json, pathlib

SCAM = [
 # --- bank and "fraud team" ---
 ("text", "bank", "HSBC: A payment of £849.00 to CURRYS ONLINE was attempted from a new device. If this was not you, secure your account now: https://hsbc-security-review.example/verify"),
 ("text", "bank", "Barclays Fraud Team: we have blocked a suspicious transfer. To confirm your identity, reply with the 6-digit code we have just texted you."),
 ("text", "bank", "NatWest: your online banking will be suspended today due to unusual activity. Restore access at natwest.account-restore.example"),
 ("call", "bank", "Hello, this is Daniel from the Lloyds fraud department. Someone in Manchester is trying to empty your account as we speak. To protect your savings I need you to move your money to a safe account that I have set up in your name. Do not tell the branch staff why, as we believe one of them is involved."),
 ("text", "bank", "Santander: a new payee 'MR K ADEYEMI' has been added. If you did not do this call our security team immediately on 020 7946 0991."),
 ("email", "bank", "From: Monzo Support <help@monzo-care.example>\nSubject: Action needed on your account\n\nHi there,\n\nWe noticed a sign-in from a device we don't recognise. As a precaution we have limited your account. Please confirm your details using the secure form below so we can lift the restriction.\n\nhttps://monzo-care.example/secure-form\n\nThanks,\nThe Monzo Team"),
 ("text", "bank", "Nationwide: we've been unable to verify your recent card payment. Please confirm your card details at https://nationwide-verify.example to avoid your card being blocked."),
 ("call", "bank", "This is the Halifax security desk. To cancel the fraudulent payment I am going to send a code to your mobile. Please read it out to me when it arrives so I can stop the transaction."),
 # --- parcels and deliveries ---
 ("text", "parcel", "Evri: we tried to deliver your parcel but nobody was home. Reschedule your delivery here: https://evri-redelivery-uk.example/book"),
 ("text", "parcel", "Royal Mail: your item is held at our depot due to an unpaid shipping fee of £2.99. Pay now to release it: https://bit.ly/rm-fee-EXAMPLE"),
 ("text", "parcel", "DPD: Your parcel has a customs charge outstanding (£3.10). Settle within 48 hours or it will be returned. dpd.customs-pay.example"),
 ("email", "parcel", "From: Parcelforce Worldwide <notifications@parcelforce-tracking.example>\nSubject: Your parcel could not be delivered\n\nDear Customer,\n\nYour parcel PF8842917GB is being held because the address label was damaged. Please update your delivery address and pay the £1.99 re-labelling fee within 3 days.\n\nUpdate now: http://parcelforce-tracking.example/address"),
 # --- government and official bodies ---
 ("text", "official", "HMRC: You are owed a tax refund of £276.48 for 2025-26. Claim it before it expires at https://hmrc-refunds.gov.uk.claim-portal.example"),
 ("call", "official", "This is an automated message from HM Revenue and Customs. A warrant has been issued for your arrest for unpaid tax. Press 1 now to speak to an officer and make a payment to avoid court action."),
 ("text", "official", "DVLA: your vehicle tax payment has failed. Update your payment details today to avoid a £1,000 fine: dvla-taxrenew.example/update"),
 ("text", "official", "GOV.UK: You are eligible for the Winter Energy Support payment of £300. Apply before 31 Jan at energy-support-govuk.example"),
 ("text", "official", "NHS: You have been in close contact with a confirmed case. Order your free test kit, postage £1.24: https://nhs-testkit-order.example"),
 ("email", "official", "From: TV Licensing <renewals@tvlicensing-payments.example>\nSubject: Your TV Licence could not be renewed\n\nDear customer,\n\nWe were unable to take your latest Direct Debit payment. Your licence will be cancelled unless you set up a new payment within 24 hours.\n\nSet up payment: https://tvlicensing-payments.example/renew"),
 ("text", "official", "PCN notice: You have an unpaid parking fine of £35 which will rise to £70 after today. Pay online: parking-fines-uk.example/pay"),
 # --- family and friends ---
 ("chat", "family", "Hi Dad its me, my phone broke so I'm using a friends old one. This is my new number for now. Are you free? I need to ask a favour"),
 ("chat", "family", "Mum my banking is locked because of the new phone and I've got rent due today. Can you transfer £940 to my landlord and I'll send it back Friday? I'll send you his account details now x"),
 ("chat", "family", "Hey nan, it's Josh. Lost my phone at work so texting from a mate's. Could you lend me £250 till payday? Don't tell mum, she'll only worry."),
 # --- boss, colleague and supplier ---
 ("email", "work", "From: Helen Marsh <helen.marsh.ceo@outlook.com>\nSubject: Are you available?\n\nHi, I'm in a board meeting all afternoon and can't take calls. I need a payment of £6,400 made to a new supplier before 3pm today. I'll forward the invoice. Please keep this confidential until the deal is announced."),
 ("chat", "work", "Hi it's Mark (director). New number, old phone is being repaired. I need you to pick up 4 x £100 Apple gift cards for the volunteer awards. Scratch off the backs and send me photos of the codes. I'll reimburse you tonight."),
 ("email", "work", "From: Accounts Receivable <accounts@harlow-catering.example>\nSubject: Change of bank account\n\nGood morning,\n\nPlease be advised that we have moved our banking to a new provider. All future payments, including the invoice due this month, should be sent to the account below. Kindly update your records and confirm once done.\n\nSort code 20-00-00, account 55779911.\n\nRegards,\nAccounts team"),
 ("email", "work", "From: IT Helpdesk <helpdesk@it-support-portal.example>\nSubject: Mailbox almost full\n\nYour mailbox has reached 98% of its limit. To keep receiving email, sign in and confirm your password within 12 hours.\n\nhttps://it-support-portal.example/mailbox"),
 ("email", "work", "From: Treasurer <treasurer.stmarks@gmail.com>\nSubject: Quick payment\n\nHello, could you please make a bank transfer of £1,250 today for the hall repairs? The builder needs it before he starts tomorrow. I'm travelling and won't be reachable by phone, so just reply here when it's done and I'll send his details."),
 # --- tech support and remote access ---
 ("call", "tech", "Hello, I'm calling from BT technical support. We've detected that your router has been hacked. I need you to go to your computer and install TeamViewer so I can remove the hackers. You are also due a £200 refund for the inconvenience."),
 ("email", "tech", "From: Microsoft Account Team <security@microsoft-alerts.example>\nSubject: Unusual sign-in activity\n\nWe detected something unusual about a recent sign-in to your Microsoft account. Please review your recent activity and verify your account to keep it secure.\n\nhttps://microsoft-alerts.example/review"),
 ("text", "tech", "Apple: Your Apple ID was used to sign in on an iPhone 15 near Leeds. If this wasn't you, reset your password: apple-id-support.example/reset"),
 ("chat", "tech", "Hi, this is WhatsApp Support. Your account will be deactivated for a terms breach. To keep it active, please send us the 6-digit verification code you just received by SMS."),
 # --- money, investment, jobs, prizes ---
 ("chat", "money", "Hello! I got your number from a recruitment agency. We have remote part-time work, earn £180 a day rating products from your phone. No experience needed. Message me on Telegram to start today."),
 ("text", "money", "Congratulations! Your mobile number has won £5,000 in the UK National Prize Draw. To claim your prize send your full name, address and bank details to claims@uk-prizedraw.example"),
 ("chat", "money", "I've been using this trading platform for 3 months, guaranteed returns of 12% a week. My mentor only takes a few new people. Start with £500 in bitcoin and I'll show you how. Keep it between us for now, places are limited."),
 ("email", "money", "From: PayPal <service@paypal-resolution.example>\nSubject: Your account has been limited\n\nDear customer,\n\nWe've limited your account after a payment of £329.99 to Gadget World. If you did not authorise this, log in to dispute the transaction and confirm your card details.\n\nhttps://paypal-resolution.example/dispute"),
 ("text", "money", "Netflix: your payment was declined. Update your billing information within 24hrs to keep watching: netf1ix-billing.example"),
 ("text", "money", "Your Amazon order #204-7719 for a Samsung TV (£1,149) has been confirmed. Not you? Call our refund team now on 0808 157 0143."),
 ("email", "money", "From: British Gas <billing@britishgas-refund.example>\nSubject: Energy refund ready\n\nOur records show you have overpaid on your energy account and are due a refund of £184.20. To receive it, please provide your card details so that we can return the money.\n\nhttps://britishgas-refund.example/claim"),
 ("chat", "money", "Hi, I'm interested in the sofa you listed. I'll pay full price. My courier will collect it, you just need to pay the £45 insurance fee first and it gets refunded to you with the payment. I've sent the link."),
 ("text", "money", "EE: Your bill is overdue. To avoid disconnection today, pay the outstanding balance of £46.12 at ee-billpay.example/secure"),
]

GENUINE = [
 # --- banks and codes ---
 ("text", "bank", "Your Northfield Bank one-time passcode is 739204. Never share this code with anyone. If you didn't request it, call us on the number on your card."),
 ("text", "bank", "Northfield Bank: Did you make a payment of £212.50 at JOHN LEWIS on card ending 4417? Reply Y if this was you or N if not. We will never ask you for your PIN or passwords."),
 ("text", "bank", "Your new debit card is on its way and should arrive within 5 working days. You can keep using your current card until then."),
 ("text", "bank", "Reminder: your Direct Debit of £42.00 to Leeds City Council will be collected on 1 February. No action is needed."),
 ("text", "bank", "482913 is your verification code for Parkside Credit Union. It expires in 5 minutes. We will never call you to ask for this code."),
 ("email", "bank", "From: Northfield Bank <statements@northfieldbank.example>\nSubject: Your January statement is ready\n\nHello Mrs Okafor,\n\nYour statement for account ending 2291 is now available in the app and in online banking. For your security we do not include links in our emails. Please open the app or type our address into your browser.\n\nNorthfield Bank"),
 ("text", "bank", "You've received £60.00 from A PATEL. Ref: dinner. Your new balance is available in the app."),
 ("text", "bank", "Use code 550118 to sign in to your Moorland Building Society account. Don't share it."),
 # --- parcels and deliveries ---
 ("text", "parcel", "Royal Mail: your parcel from Hobbycraft will be delivered today between 12:14 and 16:14. Track it at https://www.royalmail.com/track-your-item"),
 ("text", "parcel", "Your Evri parcel has been delivered and left in your porch. See the photo in the app."),
 ("text", "parcel", "DPD: Your driver Ravi will deliver your Boots order tomorrow. You can leave it with a neighbour or change the day in the DPD app."),
 ("email", "parcel", "From: Orders <orders@greenleaf-garden.example>\nSubject: Your order has been dispatched\n\nHi Sam,\n\nGood news, order 10482 (2 x terracotta planters) left our warehouse this morning and should be with you in 2 to 3 working days.\n\nThanks for shopping with us,\nGreenleaf Garden Centre"),
 # --- official bodies and health ---
 ("text", "official", "Alwoodley Medical Centre: Mr Hughes, your flu vaccination is booked for Thursday 14 January at 09:20. If you cannot attend please call 0113 496 0456."),
 ("text", "official", "NHS: You're invited to book your autumn COVID-19 vaccine. Use the NHS App or call 119."),
 ("email", "official", "From: Leeds City Council <no-reply@leeds.gov.uk>\nSubject: Your garden waste collection\n\nYour garden waste subscription runs until 30 November. Collections in your street are every second Tuesday. You can check your bin days at www.leeds.gov.uk/bins"),
 ("text", "official", "Your MOT is due on 12 March. Book with any approved test centre. Check your MOT history at www.gov.uk/check-mot-history"),
 ("text", "official", "Yorkshire Dental: you are due a check-up. Please ring the practice on 0113 496 0871 to book."),
 ("email", "official", "From: HM Revenue and Customs <no.reply@advice.hmrc.gov.uk>\nSubject: Self Assessment: deadline reminder\n\nThe deadline for your online tax return is 31 January. You can file and pay by signing in to your personal tax account. To stay safe, type www.gov.uk into your browser rather than following links in emails.\n\nHMRC will never ask for personal or financial information by email."),
 ("text", "official", "School reminder: Year 6 parents' evening is on Wednesday 20 January from 4pm. Please book a slot through the school office."),
 # --- family and friends ---
 ("chat", "family", "Hi Mum, train's delayed again so I'll be about half an hour late. Don't wait for me to eat x"),
 ("chat", "family", "Got a new phone today! Same number, just letting you know in case my replies look odd while I set it up."),
 ("chat", "family", "Can you grab milk and bread on your way home? I'll pay you back, I've no cash on me."),
 ("chat", "family", "Dad, are we still on for Sunday lunch? Shall I bring the dessert?"),
 ("chat", "family", "Happy birthday Nan!! Hope you have a lovely day. I've popped a card in the post, should arrive tomorrow."),
 # --- work ---
 ("email", "work", "From: Karen Doyle <karen.doyle@riverside-hospice.example>\nSubject: Minutes from Tuesday\n\nHi all,\n\nAttached are the minutes from Tuesday's trustees meeting. Please send any corrections by the end of next week.\n\nKaren"),
 ("email", "work", "From: Accounts <accounts@harlow-catering.example>\nSubject: Invoice 3310\n\nGood afternoon,\n\nPlease find attached invoice 3310 for the January lunch service, total £412.00, on our usual 30-day terms. Our bank details are unchanged and are printed on the invoice.\n\nKind regards,\nHarlow Catering"),
 ("chat", "work", "Morning! Could you approve my annual leave request for the 3rd to the 7th when you get a minute? No rush."),
 ("email", "work", "From: IT Service Desk <servicedesk@riverside-hospice.example>\nSubject: Planned maintenance on Saturday\n\nEmail and shared drives will be unavailable on Saturday from 8am to 10am while we install updates. You do not need to do anything. We will never ask for your password by email."),
 ("chat", "work", "I'm in a meeting until 2, can we catch up after? I'll ring you."),
 ("email", "work", "From: Tom Reid <tom.reid@riverside-hospice.example>\nSubject: Expenses\n\nHi, I've put my December mileage claim (£38.70) on the finance system for approval. Receipts are attached there. Thanks."),
 # --- shops, services and bills ---
 ("email", "money", "From: Greenleaf Garden Centre <news@greenleaf-garden.example>\nSubject: January sale now on\n\nOur winter sale starts today, with 20% off all houseplants and pots until Sunday. Find us on Harrogate Road, open 9 to 5."),
 ("text", "money", "Your table for 4 at The Old Mill is confirmed for Sat 16 Jan at 7:30pm. To cancel, call 0113 496 0220."),
 ("text", "money", "Your energy bill for December is ready to view in your online account. Your Direct Debit will be taken as usual."),
 ("text", "money", "Thanks for your order. Your prescription is ready to collect from Moortown Pharmacy."),
 ("email", "money", "From: Leeds Playhouse <boxoffice@leedsplayhouse.example>\nSubject: Your e-tickets\n\nThank you for booking. Your two tickets for Friday 22 January at 7:30pm are attached. Doors open at 6:45pm."),
 ("text", "money", "Your taxi is booked for 06:15 tomorrow. Driver details will be sent when the car is on its way."),
 ("text", "money", "Hi, it's Dave the plumber. I can come Thursday morning to look at the boiler, about 9. It's £60 call-out, pay on the day by card or cash."),
 ("text", "money", "Vodafone: you've used 80% of your monthly data. Your allowance resets on the 3rd."),
 ("email", "money", "From: Members <membership@yorkshire-walkers.example>\nSubject: Annual subscription\n\nDear member,\n\nYour annual subscription of £24 is due on 1 March. You can renew at the next meeting or by the usual standing order. If nothing has changed, there is nothing you need to do.\n\nBest wishes,\nMembership Secretary"),
 ("text", "money", "Reminder: your car is booked in for a service at Moor Allerton Garage on Monday at 8:30am."),
]

out = []
for label, rows in (("scam", SCAM), ("genuine", GENUINE)):
    for i, (channel, topic, text) in enumerate(rows):
        out.append({"id": f"{label[0].upper()}{i + 1:02d}", "label": label, "channel": channel, "topic": topic,
                    "split": "held-out" if i % 2 else "development", "text": text})
assert len(SCAM) == 40 and len(GENUINE) == 40, (len(SCAM), len(GENUINE))
path = pathlib.Path(__file__).resolve().parent.parent / "data" / "uk_test_set.json"
path.write_text(json.dumps({"name": "Scam-Sentinel UK test set", "version": "0.1", "note": "All messages are invented. See tools/build_test_set.py for the limits.", "messages": out}, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print(len(out), "messages written")
