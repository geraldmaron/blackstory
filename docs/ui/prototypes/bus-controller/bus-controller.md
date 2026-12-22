# Mark E. Dean and Dennis L. Moeller’s bus control

Source: Mark E. Dean and Dennis L. Moeller, [US patent 4,528,626, *Microcomputer System with Bus Control Means for Peripheral Processing Devices*](https://patents.google.com/patent/US4528626A/en), granted July 9, 1985. The single figure and columns 2 to 4.

## What the patent shows

- Microprocessor 1, bus controller 2, memory 3, DMA controller 4 and channel connectors 5 and 6, joined by control bus 18, system address bus 19 and local address bus 20.
- A handshake: request on bus 27, hold request on line 24, hold acknowledge on line 23, acknowledge on bus 28.
- A −MASTER line 25, common to the connectors. A peripheral processor activates it after the acknowledge, and gates 15 and 16 and transceiver 9 respond.
- With −MASTER active, the card drives buses 18, 19 and 20, and the processor and DMA controller are kept off them.

## What is illustrative

Everything physical: the board, chip bodies, pins, card and trace widths. The layout follows the block diagram. Inverter 17, line 26, line 35 and line 36 are omitted. In the last step the low-order path through latch 11 is not highlighted. The copper line shows −MASTER as active; electrically it goes low.
