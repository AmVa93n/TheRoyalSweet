import dbConnect from "@/lib/mongodb";
import orderModel from "@/models/Order.model";
import { OrderStatus } from "@/types";
import transporter from "@/lib/nodemailer";
import { render } from "@react-email/render";
import ConfirmationEmail from "@/components/email/ConfirmationEmail";
import PendingRequestEmail from "@/components/email/PendingRequestEmail";
import "@/models/Product.model";
import "@/models/CakeComponent.model";

export async function POST(req: Request) {
  const data = await req.json();
  try {
    await dbConnect();
    const newOrder = await orderModel.create(data)
    if (!newOrder) {
      return Response.json({ message: 'Failed to create order' }, { status: 400 });
    }

    await newOrder.populate({
      path: 'items',
      populate: [
        { path: 'product' },
        { path: 'customCake.dough' },
        { path: 'customCake.filling' },
        { path: 'customCake.frosting' },
        { path: 'customCake.topping' }
      ]
    });

    if (newOrder.status === OrderStatus.PENDING) {
      // Send email to the user about pending request
      await transporter.sendMail({
        from: `"Gonçalo Xavier" <goncaloxavierdocaria@gmail.com>`,
        to: newOrder.email,
        subject: newOrder.language === 'en' ? 'We have received your request' : 'Recebemos o seu pedido',
        html: await render(PendingRequestEmail({ order: JSON.parse(JSON.stringify(newOrder)) })),
      });

      // Send email to the admin about the pending request
      await transporter.sendMail({
        from: `"Gonçalo Xavier" <goncaloxavierdocaria@gmail.com>`,
        to: "goncaloxavierdocaria@gmail.com",
        subject: newOrder.language === 'en' ? 'New Pending Order' : 'Novo Pedido Pendente',
        html: await render(PendingRequestEmail({ order: JSON.parse(JSON.stringify(newOrder)) })),
      });
    } else if (newOrder.status === OrderStatus.PAID) {
      // Send email to the user about order confirmation
      await transporter.sendMail({
        from: `"Gonçalo Xavier" <goncaloxavierdocaria@gmail.com>`,
        to: newOrder.email,
        subject: newOrder.language === 'en' ? 'Order Confirmation' : 'Confirmação de Pedido',
        html: await render(ConfirmationEmail({ order: JSON.parse(JSON.stringify(newOrder)) })),
      });
    }

    return Response.json(newOrder);
  } catch (error) {
    return Response.json({ message: `Internal Server Error: ${error}` }, { status: 500 });
  }
};