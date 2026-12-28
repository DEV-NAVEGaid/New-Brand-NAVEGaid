/**
 * Email Templates for Contact Form
 * Pattern: Follow emailQueue.ts HTML structure
 */

import { EMAIL_ASSETS } from "@/lib/config/email";
import { getCalendlyUrl } from "@/lib/constants/calendly";
import { escapeHtml, stripLineBreaks } from "@/lib/utils/sanitize";

export interface ContactFormData {
  name: string;
  email: string;
  phone?: string;
  businessName?: string;
  industry?: string;
  project?: string;
  message: string;
}

/**
 * Admin Notification Email Template
 * Sent to admin when a contact form is submitted
 */
export function getContactFormAdminTemplate(data: ContactFormData): {
  subject: string;
  htmlContent: string;
} {
  return {
    subject: stripLineBreaks(
      `New Contact Form Submission from ${escapeHtml(data.name)}`,
    ),
    htmlContent: `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
  </head>
  <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif; background-color: #f3f4f6;">
    <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">

      <!-- Header with Logo -->
      <div style="padding: 40px 30px; text-align: center; background-color: #0D1F1F;">
        <span style="color: #ffffff; font-size: 24px; font-weight: 600; letter-spacing: 0.5px;">NAVEGaid</span>
      </div>

      <!-- Main Content -->
      <div style="padding: 40px 30px;">
        <h1 style="margin: 0 0 10px; color: #111827; font-size: 24px; font-weight: 600;">
          New Contact Form Submission
        </h1>
        <p style="margin: 0 0 30px; color: #6b7280; font-size: 14px;">
          Received ${new Date().toLocaleString()}
        </p>

        <!-- Contact Details Card -->
        <div style="background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 24px; margin-bottom: 20px;">
          <div style="margin-bottom: 16px;">
            <strong style="color: #374151; display: block; margin-bottom: 4px;">Name:</strong>
            <span style="color: #111827;">${escapeHtml(data.name)}</span>
          </div>
          <div style="margin-bottom: 16px;">
            <strong style="color: #374151; display: block; margin-bottom: 4px;">Email:</strong>
            <a href="mailto:${escapeHtml(data.email)}" style="color: #4270EC; text-decoration: none;">${escapeHtml(data.email)}</a>
          </div>
          ${
            data.phone
              ? `
          <div style="margin-bottom: 16px;">
            <strong style="color: #374151; display: block; margin-bottom: 4px;">Phone:</strong>
            <a href="tel:${escapeHtml(data.phone)}" style="color: #4270EC; text-decoration: none;">${escapeHtml(data.phone)}</a>
          </div>
          `
              : ""
          }
          ${
            data.businessName
              ? `
          <div style="margin-bottom: 16px;">
            <strong style="color: #374151; display: block; margin-bottom: 4px;">Business Name or Website:</strong>
            <span style="color: #111827;">${escapeHtml(data.businessName)}</span>
          </div>
          `
              : ""
          }
          ${
            data.industry
              ? `
          <div style="margin-bottom: 16px;">
            <strong style="color: #374151; display: block; margin-bottom: 4px;">Industry:</strong>
            <span style="color: #111827;">${escapeHtml(data.industry)}</span>
          </div>
          `
              : ""
          }
          ${
            data.project
              ? `
          <div style="margin-bottom: 16px;">
            <strong style="color: #374151; display: block; margin-bottom: 4px;">Project Type:</strong>
            <span style="color: #111827;">${escapeHtml(data.project)}</span>
          </div>
          `
              : ""
          }
        </div>

        <!-- Message -->
        <div style="margin-bottom: 30px;">
          <strong style="color: #374151; display: block; margin-bottom: 8px;">Message:</strong>
          <div style="background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; white-space: pre-wrap; font-size: 14px; line-height: 1.6; color: #111827;">
${escapeHtml(data.message)}
          </div>
        </div>

        <!-- CTA Button -->
        <div style="text-align: center;">
          <a href="mailto:${escapeHtml(data.email)}?subject=${encodeURIComponent("Re: Your inquiry to NAVEGaid")}&amp;body=${encodeURIComponent(`Hi ${data.name},\r\n\r\nThank you for reaching out to NAVEGaid.\r\n\r\n`)}"
             style="display: inline-block; background-color: #0D1F1F; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: 600;">
            Reply Now
          </a>
        </div>
      </div>

      <!-- Footer -->
      <div style="padding: 20px 30px; text-align: center; border-top: 1px solid #e5e7eb; background-color: #f9fafb;">
        <p style="margin: 0; color: #6b7280; font-size: 12px;">
          This is an automated notification from your NAVEGaid website contact form.
        </p>
      </div>

    </div>
  </body>
</html>
    `,
  };
}

/**
 * User Thank-You Email Template
 * Sent to user after submitting the contact form
 * Now uses unified design with personalization
 */
export function getContactFormUserTemplate(
  name: string,
  _email: string,
  _additionalContext?: {
    phone?: string;
    projectType?: string;
    messagePreview?: string;
  },
  locale?: string,
): {
  subject: string;
  htmlContent: string;
} {
  const calendlyLink = getCalendlyUrl(locale || "en");
  const currentYear = new Date().getFullYear();

  return {
    subject: "Thanks for reaching out - We'll be in touch soon!",
    htmlContent:
      `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="format-detection" content="telephone=no,address=no,email=no,date=no">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>We're excited to start your journey with NAVEGaid</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:AllowPNG/>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
  <style>
    /* Reset */
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
    body { margin: 0; padding: 0; width: 100% !important; height: 100% !important; }

    /* Responsive */
    @media only screen and (max-width: 600px) {
      .email-container { width: 100% !important; }
      .mobile-padding { padding: 20px !important; }
      .mobile-stack { display: block !important; width: 100% !important; }
      .mobile-center { text-align: center !important; }
      .mobile-hide { display: none !important; }
      h1 { font-size: 24px !important; line-height: 1.3 !important; }
      h2 { font-size: 20px !important; }
      .service-text { padding: 16px !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f0f1f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">

  <!-- Preview Text -->
  <div style="display: none; max-height: 0; overflow: hidden; mso-hide: all;">
    We're excited to start your journey with NAVEGaid. Schedule your consultation to get started!
  </div>

  <!-- Email Container -->
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #f0f1f5;">
    <tr>
      <td align="center" style="padding: 20px 10px;">

        <!-- Main Email Card -->
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="600" class="email-container" style="max-width: 600px; background-color: #ffffff; border-radius: 0; overflow: hidden;">

          <!-- HERO IMAGE -->
          <tr>
            <td>
              <img src="${EMAIL_ASSETS.hero}" width="600" alt="Welcome to NAVEGaid" style="display: block; width: 100%; height: auto; max-width: 600px;">
            </td>
          </tr>

          <!-- Intro Text -->
          <tr>
            <td style="padding: 24px 20px 10px 20px;">
              <p style="margin: 0; font-size: 16px; font-weight: 700; line-height: 1.3; color: #000000; text-align: center;">
                Hello ${escapeHtml(name)}, we're excited to start your journey with NAVEGaid.
              </p>
            </td>
          </tr>

          <tr>
            <td style="font-size: 0; height: 16px;" height="16">&nbsp;</td>
          </tr>

          <tr>
            <td style="padding: 0 20px;">
              <p style="margin: 0; font-size: 16px; line-height: 1.3; color: #000000; text-align: left;">
                As the next step, let's schedule your consultation so we can provide you with the support you need. You can easily reach out to us using the link below.
              </p>
            </td>
          </tr>

          <tr>
            <td style="font-size: 0; height: 16px;" height="16">&nbsp;</td>
          </tr>

          <!-- Book Your Call Button -->
          <tr>
            <td align="center" style="padding: 0 24px 32px 24px;">
              <a href="${calendlyLink}" target="_blank" style="display: inline-block; text-decoration: none;">
                <img src="${EMAIL_ASSETS.ctaButton}" width="160" alt="Book Your Call" style="display: block; width: 160px; height: auto; border-radius: 50px;">
              </a>
            </td>
          </tr>

          <!-- Stats Section -->
          <tr>
            <td style="background-color: #000000; padding: 32px 24px;">
              <h2 style="margin: 0 0 24px 0; font-size: 18px; font-weight: 600; color: #ffffff; text-align: center; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                Driving Growth & Success
              </h2>

              <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                <tr>
                  <td width="48%" valign="top" class="mobile-stack" style="padding-right: 12px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                      <tr>
                        <td>
                          <img src="${EMAIL_ASSETS.arrow}" width="24" alt="" style="display: block; width: 24px; height: auto; margin-bottom: 12px;">
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-bottom: 8px;">
                          <span style="font-size: 18.667px; font-weight: 700; color: #ffffff; font-family: Georgia, serif; letter-spacing: -0.032em;">300+ projects delivered</span>
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #cccccc;">
                            Proven track record driving success and satisfaction for clients.
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>

                  <td width="48%" valign="top" class="mobile-stack" style="padding-left: 12px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                      <tr>
                        <td>
                          <img src="${EMAIL_ASSETS.arrow}" width="24" alt="" style="display: block; width: 24px; height: auto; margin-bottom: 12px;">
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-bottom: 8px;">
                          <span style="font-size: 18.667px; font-weight: 700; color: #ffffff; font-family: Georgia, serif; letter-spacing: -0.032em;">126% revenue growth</span>
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #cccccc;">
                            Our trusted strategies help clients achieve remarkable revenue growth and sustainable business success.
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Unlock Advantages Header -->
          <tr>
            <td style="background-color: #000000; padding: 12px 20px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                <tr>
                  <td width="87.43%" valign="middle">
                    <span style="font-size: 26.667px; font-weight: 400; color: #ffffff; font-family: Georgia, serif; letter-spacing: -0.016em;">Unlock these advantages</span>
                  </td>
                  <td width="16" style="font-size: 0;">&nbsp;</td>
                  <td width="9.71%" valign="middle" align="right">
                    <img src="${EMAIL_ASSETS.chartIcon}" width="33" alt="" style="display: block; width: 33px; height: auto;">
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="font-size: 0; height: 16px;" height="16">&nbsp;</td>
          </tr>

          <!-- Service 1: Shopify Plus -->
          <tr>
            <td style="padding: 0 20px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                <tr>
                  <td width="50.03%" valign="top" class="mobile-stack" style="background-color: #ffffff;">
                    <span style="font-size: 21.333px; font-weight: 700; color: #000000; font-family: Georgia, serif; letter-spacing: -0.032em;">Shopify Plus Development</span>
                    <table cellpadding="0" cellspacing="0" border="0" style="width: 100%; margin-top: 16px;">
                      <tr>
                        <td>
                          <table cellpadding="0" cellspacing="0" border="0" style="width: 100%; max-width: 281px;">
                            <tr>
                              <td height="2" style="height: 2px; border-radius: 999px; line-height: 2px; font-size: 0; background-color: #000000;">&nbsp;</td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                    <table cellpadding="0" cellspacing="0" border="0" style="width: 100%; margin-top: 16px;">
                      <tr>
                        <td>
                          <span style="font-size: 16px; font-weight: 700; color: #ffffff; background-color: #0d1f1f;">Custom Shopify Plus stores built for scale. We handle everything from theme development to complex integrations, ensuring your store is fast, secure, and optimized for conversions.</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td width="24" style="font-size: 0;">&nbsp;</td>
                  <td width="45.68%" valign="top" class="mobile-stack">
                    <img src="${EMAIL_ASSETS.services.shopify}" width="256" alt="300+ projects" style="display: block; width: 100%; height: auto;">
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="font-size: 0; height: 16px;" height="16">&nbsp;</td>
          </tr>

          <!-- Service 2: Performance -->
          <tr>
            <td style="padding: 0 20px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                <tr>
                  <td width="44.41%" valign="top" class="mobile-stack">
                    <img src="${EMAIL_ASSETS.services.performance}" width="249" alt="Performance Graph" style="display: block; width: 100%; height: auto;">
                  </td>
                  <td width="24" style="font-size: 0;">&nbsp;</td>
                  <td width="51.30%" valign="top" class="mobile-stack" style="background-color: #ffffff;">
                    <span style="font-size: 21.333px; font-weight: 700; color: #000000; font-family: Georgia, serif; letter-spacing: -0.032em;">Performance Optimization</span>
                    <table cellpadding="0" cellspacing="0" border="0" style="width: 100%; margin-top: 16px;">
                      <tr>
                        <td>
                          <table cellpadding="0" cellspacing="0" border="0" style="width: 100%; max-width: 288px;">
                            <tr>
                              <td height="2" style="height: 2px; border-radius: 999px; line-height: 2px; font-size: 0; background-color: #000000;">&nbsp;</td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                    <table cellpadding="0" cellspacing="0" border="0" style="width: 100%; margin-top: 16px;">
                      <tr>
                        <td>
                          <span style="font-size: 16px; font-weight: 700; color: #ffffff; background-color: #0d1f1f;">Speed matters. We optimize every aspect of your store to ensure lightning-fast load times, improved Core Web Vitals, and better SEO rankings that drive organic traffic.</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="font-size: 0; height: 16px;" height="16">&nbsp;</td>
          </tr>

          <!-- Service 3: CRO -->
          <tr>
            <td style="padding: 0 20px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                <tr>
                  <td width="47.86%" valign="top" class="mobile-stack" style="background-color: #ffffff;">
                    <span style="font-size: 21.333px; font-weight: 700; color: #000000; font-family: Georgia, serif; letter-spacing: -0.032em;">Conversion Rate Optimization</span>
                    <table cellpadding="0" cellspacing="0" border="0" style="width: 100%; margin-top: 16px;">
                      <tr>
                        <td>
                          <table cellpadding="0" cellspacing="0" border="0" style="width: 100%; max-width: 268px;">
                            <tr>
                              <td height="2" style="height: 2px; border-radius: 999px; line-height: 2px; font-size: 0; background-color: #000000;">&nbsp;</td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                    <table cellpadding="0" cellspacing="0" border="0" style="width: 100%; margin-top: 16px;">
                      <tr>
                        <td>
                          <span style="font-size: 16px; font-weight: 700; color: #ffffff; background-color: #0d1f1f;">Data-driven CRO that increases your bottom line. We analyze user behavior, run A/B tests, and implement proven strategies to turn more visitors into customers.</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td width="24" style="font-size: 0;">&nbsp;</td>
                  <td width="47.86%" valign="top" class="mobile-stack">
                    <img src="${EMAIL_ASSETS.services.cro}" width="268" alt="CRO Stats" style="display: block; width: 100%; height: auto;">
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="font-size: 0; height: 16px;" height="16">&nbsp;</td>
          </tr>

          <!-- Ready to Elevate CTA -->
          <tr>
            <td align="center" style="padding: 16px 24px 8px 24px;">
              <p style="margin: 0; font-size: 17.333px; color: #000000; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; text-align: center;">
                Ready to Elevate Your Website? <strong>Let's make it happen together.</strong>
              </p>
            </td>
          </tr>

          <tr>
            <td align="center" style="padding: 16px 24px 32px 24px;">
              <a href="${calendlyLink}" target="_blank" style="display: inline-block; text-decoration: none;">
                <img src="${EMAIL_ASSETS.ctaButton}" width="160" alt="Book Your Call" style="display: block; width: 160px; height: auto; border-radius: 50px;">
              </a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #000000; padding: 40px 24px; text-align: center;">
              <h2 style="margin: 0 0 16px 0; font-size: 28px; font-weight: 700; color: #ffffff; font-family: Georgia, serif;">
                Thank you!
              </h2>
              <p style="margin: 0 0 24px 0; font-size: 13px; line-height: 1.6; color: #999999; max-width: 400px; margin-left: auto; margin-right: auto;">
                You're receiving this email because you trusted NAVEGaid to guide your growth, and we're here to give you the strategies that will truly move your business forward.
              </p>
              <p style="margin: 0 0 24px 0; font-size: 12px; color: #666666;">
                © ${currentYear} NAVEGaid. All rights reserved.
              </p>
              <img src="${EMAIL_ASSETS.logoWhite}" width="100" alt="NAVEGaid" style="display: block; width: 100px; height: auto; margin: 0 auto;">
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>`.trim(),
  };
}
