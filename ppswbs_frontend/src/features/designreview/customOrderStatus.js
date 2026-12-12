/**
 * Unified Custom Order status classification & localization helpers for Feature-004 / Custom Manufacturing.
 * Used across Staff Operations, Manager Operations, and Member My Custom Orders views.
 */

export const ORDER_STAGES = [
  {
    key: 'QUOTE_PENDING',
    label: 'Chờ Quản lý duyệt',
    enLabel: 'Awaiting manager approval',
    desc: 'Đã gửi báo giá, đang chờ Quản lý phê duyệt',
    productionStatus: null,
    fulfilmentStatus: null,
    status: 'QUOTE_PENDING',
    color: '#ea580c',
    bg: '#ffedd5',
  },
  {
    key: 'FULL_PAYMENT_PENDING',
    label: 'Chờ khách thanh toán',
    enLabel: 'Awaiting customer payment',
    desc: 'Quản lý đã duyệt báo giá, chờ hội viên thanh toán 100%',
    productionStatus: null,
    fulfilmentStatus: null,
    status: 'FULL_PAYMENT_PENDING',
    color: '#d97706',
    bg: '#fef3c7',
  },
  {
    key: 'PAID',
    label: 'Chuẩn bị gia công',
    enLabel: 'Preparing production',
    desc: 'Đã thanh toán 100%, chờ đưa vào xưởng chế tác',
    productionStatus: 'PENDING',
    fulfilmentStatus: null,
    status: 'PAID',
    color: '#0284c7',
    bg: '#e0f2fe',
  },
  {
    key: 'IN_PRODUCTION',
    label: 'Đang gia công',
    enLabel: 'In production',
    desc: 'Đang chế tác thủ công tại xưởng kim hoàn',
    productionStatus: 'IN_PRODUCTION',
    fulfilmentStatus: null,
    status: 'IN_PRODUCTION',
    color: '#b45309',
    bg: '#fef3c7',
  },
  {
    key: 'READY_FOR_FULFILMENT',
    label: 'Sẵn sàng giao hàng',
    enLabel: 'Ready for fulfilment',
    desc: 'Đã chế tác xong, sẵn sàng đóng gói hoặc chờ nhận tại cửa hàng',
    productionStatus: 'COMPLETED',
    fulfilmentStatus: 'READY_FOR_FULFILMENT',
    status: 'READY_FOR_FULFILMENT',
    color: '#15803d',
    bg: '#dcfce7',
  },
  {
    key: 'AWAITING_SHIPPER',
    label: 'Chờ nhân viên nhận giao',
    enLabel: 'Awaiting inner-city shipper',
    desc: 'Đã đóng gói xong, chờ nhân viên cửa hàng nhận đơn giao nội thành',
    productionStatus: 'COMPLETED',
    fulfilmentStatus: 'AWAITING_SHIPPER',
    status: 'READY_FOR_FULFILMENT',
    color: '#7c3aed',
    bg: '#f3e8ff',
  },
  {
    key: 'SCHEDULING',
    label: 'Chờ hẹn lịch giao',
    enLabel: 'Scheduling delivery',
    desc: 'Nhân viên đã nhận đơn và đang liên hệ hẹn ngày/khung giờ giao',
    productionStatus: 'COMPLETED',
    fulfilmentStatus: 'SCHEDULING',
    status: 'READY_FOR_FULFILMENT',
    color: '#0369a1',
    bg: '#e0f2fe',
  },
  {
    key: 'SCHEDULED',
    label: 'Đã hẹn lịch giao',
    enLabel: 'Delivery scheduled',
    desc: 'Đã chốt ngày và khung giờ giao nội thành với khách hàng',
    productionStatus: 'COMPLETED',
    fulfilmentStatus: 'SCHEDULED',
    status: 'READY_FOR_FULFILMENT',
    color: '#0284c7',
    bg: '#e0f2fe',
  },
  {
    key: 'OUT_FOR_DELIVERY',
    label: 'Đang giao nội thành',
    enLabel: 'Out for delivery',
    desc: 'Nhân viên cửa hàng đang trên đường giao hàng nội thành',
    productionStatus: 'COMPLETED',
    fulfilmentStatus: 'OUT_FOR_DELIVERY',
    status: 'DELIVERING',
    color: '#0891b2',
    bg: '#cffafe',
  },
  {
    key: 'RETURNING',
    label: 'Chờ nhận lại tại cửa hàng',
    enLabel: 'Returning to branch',
    desc: 'Đơn giao không thành công / không đạt kiểm tra, đang mang về chi nhánh',
    productionStatus: 'COMPLETED',
    fulfilmentStatus: 'RETURNING',
    status: 'READY_FOR_FULFILMENT',
    color: '#b45309',
    bg: '#fef3c7',
  },
  {
    key: 'READY_FOR_PICKUP',
    label: 'Chờ khách nhận tại shop',
    enLabel: 'Ready for pickup (indefinite)',
    desc: 'Đã sẵn sàng tại chi nhánh (giữ hàng vô thời hạn)',
    productionStatus: 'COMPLETED',
    fulfilmentStatus: 'READY_FOR_PICKUP',
    status: 'READY_FOR_PICKUP',
    color: '#15803d',
    bg: '#dcfce7',
  },
  {
    key: 'READY_FOR_CARRIER',
    label: 'Chờ GHTK lấy hàng',
    enLabel: 'Ready for GHTK pickup',
    desc: 'Shop đã đóng gói xong và bàn giao cho bưu tá GHTK đến lấy (đơn cũ)',
    productionStatus: 'COMPLETED',
    fulfilmentStatus: 'READY_FOR_CARRIER',
    status: 'READY_FOR_CARRIER',
    color: '#7c3aed',
    bg: '#f3e8ff',
  },
  {
    key: 'DELIVERING',
    label: 'Đã giao GHTK',
    enLabel: 'Handed to GHTK',
    desc: 'Bưu tá GHTK đã lấy hàng và đang giao tới bạn (đơn cũ)',
    productionStatus: 'COMPLETED',
    fulfilmentStatus: 'HANDED_TO_CARRIER',
    status: 'DELIVERING',
    color: '#0891b2',
    bg: '#cffafe',
  },
  {
    key: 'CLOSED',
    label: 'Hoàn thành',
    enLabel: 'Completed',
    desc: 'Khách hàng đã nhận sản phẩm thành công / hoàn tất đơn hàng',
    productionStatus: 'COMPLETED',
    fulfilmentStatus: 'DELIVERED',
    status: 'CLOSED',
    color: '#334155',
    bg: '#e2e8f0',
  },
  {
    key: 'CANCELLED',
    label: 'Đã hủy',
    enLabel: 'Cancelled',
    desc: 'Đơn hàng đã hủy hoặc quá hạn thanh toán',
    productionStatus: null,
    fulfilmentStatus: null,
    status: 'CANCELLED',
    color: '#dc2626',
    bg: '#fee2e2',
  },
];

/**
 * Normalizes an order's state into one of the 4 operational stages
 * or its pre-payment status (FULL_PAYMENT_PENDING, QUOTE_PENDING, etc.).
 */
export function getOrderStage(order) {
  if (!order) return 'UNKNOWN';

  const status = (order.status || '').toUpperCase();
  const prodStatus = (order.productionStatus || '').toUpperCase();
  const fulfStatus = (order.fulfilmentStatus || '').toUpperCase();
  const shipStatus = (order.shipmentStatus || '').toUpperCase();
  const quoteStatus = (order.quote?.status || '').toUpperCase();

  // Physical return in transit takes priority over CANCELLED until RECEIVED_BACK -> RETURNED
  if (fulfStatus === 'RETURNING' || shipStatus === 'RETURNING') {
    return 'RETURNING';
  }

  // Cancelled / expired
  if (status === 'CANCELLED' || status === 'QUOTE_EXPIRED' || quoteStatus === 'CANCELLED' || quoteStatus === 'QUOTE_EXPIRED') {
    return 'CANCELLED';
  }

  // Closed / Delivered / Picked up
  if (status === 'CLOSED' || status === 'COMPLETED' || fulfStatus === 'DELIVERED' || fulfStatus === 'PICKED_UP' || shipStatus === 'DELIVERED' || shipStatus === 'PICKED_UP') {
    return 'CLOSED';
  }

  if (status === 'READY_FOR_PICKUP' || fulfStatus === 'READY_FOR_PICKUP' || shipStatus === 'READY_FOR_PICKUP' || shipStatus === 'SWITCHED_TO_PICKUP') {
    return 'READY_FOR_PICKUP';
  }

  if (fulfStatus === 'OUT_FOR_DELIVERY' || shipStatus === 'OUT_FOR_DELIVERY') {
    return 'OUT_FOR_DELIVERY';
  }

  if (fulfStatus === 'SCHEDULED' || shipStatus === 'SCHEDULED') {
    return 'SCHEDULED';
  }

  if (fulfStatus === 'SCHEDULING' || shipStatus === 'SCHEDULING') {
    return 'SCHEDULING';
  }

  if (fulfStatus === 'AWAITING_SHIPPER' || shipStatus === 'AWAITING_SHIPPER') {
    return 'AWAITING_SHIPPER';
  }

  // Delivering / In Transit / Handed to carrier (legacy GHTK)
  if (status === 'DELIVERING' || fulfStatus === 'HANDED_TO_CARRIER' || fulfStatus === 'IN_TRANSIT') {
    return 'DELIVERING';
  }

  // Ready for GHTK pickup (legacy GHTK)
  if (status === 'READY_FOR_CARRIER' || fulfStatus === 'READY_FOR_CARRIER') {
    return 'READY_FOR_CARRIER';
  }

  // Ready for delivery / packing
  if (status === 'READY_FOR_FULFILMENT' || fulfStatus === 'READY_FOR_FULFILMENT' || fulfStatus === 'PREPARING') {
    return 'READY_FOR_FULFILMENT';
  }

  // In production crafting
  if (status === 'IN_PRODUCTION' || prodStatus === 'IN_PRODUCTION') {
    return 'IN_PRODUCTION';
  }

  // Awaiting production / Paid
  if (status === 'PAID' || quoteStatus === 'PAID' || prodStatus === 'PENDING') {
    return 'PAID';
  }

  // Awaiting customer full payment
  if (status === 'FULL_PAYMENT_PENDING' || quoteStatus === 'QUOTE_READY') {
    return 'FULL_PAYMENT_PENDING';
  }

  // Quote waiting for manager approval
  if (status === 'QUOTE_PENDING' || quoteStatus === 'QUOTE_PENDING') {
    return 'QUOTE_PENDING';
  }

  return status || 'QUOTE_PENDING';
}

/**
 * Returns stage configuration object by key.
 */
export function getStageConfig(stageKey) {
  return ORDER_STAGES.find((s) => s.key === stageKey) || {
    key: stageKey,
    label: stageKey,
    enLabel: stageKey,
    desc: '',
    color: '#64748b',
    bg: '#f1f5f9',
  };
}

/**
 * Friendly label for production status.
 */
export function getProductionStatusLabel(prodStatus, isPaid = true, lang = 'vi') {
  const en = lang === 'en';
  if (!prodStatus) return isPaid ? (en ? 'Preparing crafting' : 'Chờ chế tác') : (en ? 'Not started' : 'Chưa bắt đầu');
  const s = String(prodStatus).toUpperCase();
  if (s === 'PENDING') return en ? 'Preparing crafting' : 'Chờ chế tác';
  if (s === 'IN_PRODUCTION') return en ? 'In workshop production' : 'Đang gia công tại xưởng';
  if (s === 'COMPLETED') return en ? 'Crafting completed' : 'Đã hoàn thành chế tác';
  return prodStatus;
}

/**
 * Friendly label for fulfilment status.
 */
export function getFulfilmentStatusLabel(fulfStatus, lang = 'vi') {
  const en = lang === 'en';
  if (!fulfStatus) return en ? 'Not handed over' : 'Chưa bàn giao';
  const s = String(fulfStatus).toUpperCase();
  if (s === 'READY_FOR_FULFILMENT' || s === 'PREPARING') return en ? 'Awaiting packing' : 'Chờ đóng gói';
  if (s === 'AWAITING_SHIPPER') return en ? 'Awaiting staff shipper' : 'Chờ nhân viên nhận giao';
  if (s === 'SCHEDULING') return en ? 'Scheduling delivery' : 'Chờ hẹn lịch giao';
  if (s === 'SCHEDULED') return en ? 'Delivery scheduled' : 'Đã hẹn lịch giao';
  if (s === 'OUT_FOR_DELIVERY') return en ? 'Out for inner-city delivery' : 'Đang giao nội thành';
  if (s === 'RETURNING') return en ? 'Returning to branch' : 'Đang trả về chi nhánh';
  if (s === 'RETURNED') return en ? 'Returned to branch' : 'Đã hoàn về chi nhánh';
  if (s === 'READY_FOR_PICKUP' || s === 'SWITCHED_TO_PICKUP') {
    return en ? 'Ready for store pickup (held indefinitely)' : 'Chờ khách nhận tại shop (vô thời hạn)';
  }
  if (s === 'PICKED_UP') return en ? 'Picked up at store' : 'Khách đã nhận tại cửa hàng';
  if (s === 'READY_FOR_CARRIER') return en ? 'Awaiting GHTK pickup' : 'Chờ GHTK lấy hàng';
  if (s === 'HANDED_TO_CARRIER' || s === 'IN_TRANSIT') return en ? 'Handed to GHTK' : 'Đã giao GHTK';
  if (s === 'DELIVERED') return en ? 'Completed' : 'Hoàn thành';
  return fulfStatus;
}

/**
 * Resolves badge display text and colors for both internal staff and members.
 */
export function getOrderBadgeInfo(order, lang = 'vi') {
  const en = lang === 'en';
  if (!order) return { text: en ? 'Unknown' : 'Không rõ', color: '#64748b', bg: '#f1f5f9' };

  const stage = getOrderStage(order);
  const quote = order.quote;
  const expired = quote?.expiresAt ? new Date() > new Date(quote.expiresAt) || quote.status === 'QUOTE_EXPIRED' : false;

  switch (stage) {
    case 'PAID':
      return { text: en ? 'Preparing production' : 'Chuẩn bị gia công', color: '#0284c7', bg: '#e0f2fe' };
    case 'IN_PRODUCTION':
      return { text: en ? 'In production' : 'Đang gia công', color: '#b45309', bg: '#fef3c7' };
    case 'READY_FOR_FULFILMENT':
      return { text: en ? 'Ready for fulfilment' : 'Sẵn sàng giao hàng', color: '#15803d', bg: '#dcfce7' };
    case 'AWAITING_SHIPPER':
      return { text: en ? 'Awaiting inner-city shipper' : 'Chờ nhân viên nhận giao', color: '#7c3aed', bg: '#f3e8ff' };
    case 'SCHEDULING':
      return { text: en ? 'Scheduling delivery' : 'Chờ hẹn lịch giao', color: '#0369a1', bg: '#e0f2fe' };
    case 'SCHEDULED':
      return { text: en ? 'Delivery scheduled' : 'Đã hẹn lịch giao', color: '#0284c7', bg: '#e0f2fe' };
    case 'OUT_FOR_DELIVERY':
      return { text: en ? 'Out for delivery' : 'Đang giao nội thành', color: '#0891b2', bg: '#cffafe' };
    case 'RETURNING':
      return { text: en ? 'Returning to branch' : 'Chờ nhận lại hàng', color: '#b45309', bg: '#fef3c7' };
    case 'READY_FOR_PICKUP':
      return { text: en ? 'Ready for store pickup' : 'Chờ nhận tại cửa hàng', color: '#15803d', bg: '#dcfce7' };
    case 'READY_FOR_CARRIER':
      return { text: en ? 'Awaiting GHTK pickup' : 'Chờ GHTK lấy hàng', color: '#7c3aed', bg: '#f3e8ff' };
    case 'DELIVERING':
      return { text: en ? 'Handed to GHTK' : 'Đã giao GHTK', color: '#0891b2', bg: '#cffafe' };
    case 'CLOSED':
      return { text: en ? 'Completed' : 'Hoàn thành', color: '#334155', bg: '#e2e8f0' };
    case 'CANCELLED':
      return { text: en ? 'Cancelled' : 'Đã hủy', color: '#dc2626', bg: '#fee2e2' };
    case 'FULL_PAYMENT_PENDING':
      return expired
        ? { text: en ? 'Cancelled (Expired)' : 'Đã hủy (Quá hạn)', color: '#dc2626', bg: '#fee2e2' }
        : { text: en ? 'Awaiting payment (100%)' : 'Chờ thanh toán (100%)', color: '#d97706', bg: '#fef3c7' };
    case 'QUOTE_PENDING':
      return { text: en ? 'Processing' : 'Đang xử lý', color: '#ea580c', bg: '#ffedd5' };
    case 'QUOTE_EXPIRED':
      return { text: en ? 'Cancelled (Expired)' : 'Đã hủy (Quá hạn)', color: '#dc2626', bg: '#fee2e2' };
    default:
      return { text: stage, color: '#64748b', bg: '#f1f5f9' };
  }
}
