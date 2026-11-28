use anchor_lang::prelude::*;
use anchor_lang::system_program;

// Replace with deployed Devnet program keypair address via `anchor keys sync`
declare_id!("GrntS11111111111111111111111111111111111111");

#[program]
pub mod grantseal {
    use super::*;

    pub fn initialize_round(
        ctx: Context<InitializeRound>,
        round_seed: [u8; 16],
        tranche_lamports: u64,
        max_disbursements: u16,
    ) -> Result<()> {
        require!(tranche_lamports > 0, GrantSealError::InvalidTrancheAmount);
        require!(max_disbursements > 0, GrantSealError::InvalidMaxDisbursements);

        let vault = &mut ctx.accounts.round_vault;
        vault.organizer = ctx.accounts.organizer.key();
        vault.round_seed = round_seed;
        vault.tranche_lamports = tranche_lamports;
        vault.max_disbursements = max_disbursements;
        vault.disbursed_count = 0;
        vault.total_disbursed_lamports = 0;
        vault.bump = ctx.bumps.round_vault;

        Ok(())
    }

    pub fn fund_round(ctx: Context<FundRound>, lamports: u64) -> Result<()> {
        require!(lamports > 0, GrantSealError::InvalidTrancheAmount);

        let cpi_ctx = CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.funder.to_account_info(),
                to: ctx.accounts.round_vault.to_account_info(),
            },
        );
        system_program::transfer(cpi_ctx, lamports)?;
        Ok(())
    }

    pub fn attest_and_disburse(
        ctx: Context<AttestAndDisburse>,
        submission_seed: [u8; 16],
        snapshot_version: u16,
        evidence_sha256: [u8; 32],
    ) -> Result<()> {
        let vault = &mut ctx.accounts.round_vault;
        require_keys_eq!(
            vault.organizer,
            ctx.accounts.organizer.key(),
            GrantSealError::UnauthorizedOrganizer
        );
        require!(
            vault.disbursed_count < vault.max_disbursements,
            GrantSealError::RoundCapReached
        );

        let amount = vault.tranche_lamports;
        let rent_min = Rent::get()?.minimum_balance(RoundVault::INIT_SPACE);
        let available = vault
            .to_account_info()
            .lamports()
            .saturating_sub(rent_min);
        require!(available >= amount, GrantSealError::InsufficientVaultFunds);

        **vault.to_account_info().try_borrow_mut_lamports()? -= amount;
        **ctx
            .accounts
            .recipient
            .to_account_info()
            .try_borrow_mut_lamports()? += amount;

        vault.disbursed_count = vault
            .disbursed_count
            .checked_add(1)
            .ok_or(GrantSealError::MathOverflow)?;
        vault.total_disbursed_lamports = vault
            .total_disbursed_lamports
            .checked_add(amount)
            .ok_or(GrantSealError::MathOverflow)?;

        let receipt = &mut ctx.accounts.receipt;
        receipt.round_vault = vault.key();
        receipt.recipient = ctx.accounts.recipient.key();
        receipt.submission_seed = submission_seed;
        receipt.snapshot_version = snapshot_version;
        receipt.amount_lamports = amount;
        receipt.evidence_sha256 = evidence_sha256;
        receipt.disbursed_at = Clock::get()?.unix_timestamp;
        receipt.bump = ctx.bumps.receipt;

        emit!(TrancheSealedEvent {
            round_vault: vault.key(),
            recipient: ctx.accounts.recipient.key(),
            snapshot_version,
            amount_lamports: amount,
            evidence_sha256,
        });

        Ok(())
    }

    pub fn reclaim_unspent(ctx: Context<ReclaimUnspent>, lamports: u64) -> Result<()> {
        let vault = &mut ctx.accounts.round_vault;
        require_keys_eq!(
            vault.organizer,
            ctx.accounts.organizer.key(),
            GrantSealError::UnauthorizedOrganizer
        );

        let rent_min = Rent::get()?.minimum_balance(RoundVault::INIT_SPACE);
        let available = vault
            .to_account_info()
            .lamports()
            .saturating_sub(rent_min);
        require!(available >= lamports, GrantSealError::InsufficientVaultFunds);

        **vault.to_account_info().try_borrow_mut_lamports()? -= lamports;
        **ctx
            .accounts
            .organizer
            .to_account_info()
            .try_borrow_mut_lamports()? += lamports;

        Ok(())
    }
}

#[derive(Accounts)]
#[instruction(round_seed: [u8; 16])]
pub struct InitializeRound<'info> {
    #[account(mut)]
    pub organizer: Signer<'info>,
    #[account(
        init,
        payer = organizer,
        space = RoundVault::INIT_SPACE,
        seeds = [b"round_vault", organizer.key().as_ref(), &round_seed],
        bump
    )]
    pub round_vault: Account<'info, RoundVault>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct FundRound<'info> {
    #[account(mut)]
    pub funder: Signer<'info>,
    #[account(mut)]
    pub round_vault: Account<'info, RoundVault>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(submission_seed: [u8; 16])]
pub struct AttestAndDisburse<'info> {
    #[account(mut)]
    pub organizer: Signer<'info>,
    #[account(
        mut,
        seeds = [b"round_vault", round_vault.organizer.as_ref(), &round_vault.round_seed],
        bump = round_vault.bump
    )]
    pub round_vault: Account<'info, RoundVault>,
    /// CHECK: Recipient Solana wallet receives lamports from the round vault PDA.
    #[account(mut)]
    pub recipient: UncheckedAccount<'info>,
    #[account(
        init,
        payer = organizer,
        space = DisbursementReceipt::INIT_SPACE,
        seeds = [b"receipt", round_vault.key().as_ref(), &submission_seed],
        bump
    )]
    pub receipt: Account<'info, DisbursementReceipt>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ReclaimUnspent<'info> {
    #[account(mut)]
    pub organizer: Signer<'info>,
    #[account(
        mut,
        seeds = [b"round_vault", round_vault.organizer.as_ref(), &round_vault.round_seed],
        bump = round_vault.bump
    )]
    pub round_vault: Account<'info, RoundVault>,
}

#[account]
pub struct RoundVault {
    pub organizer: Pubkey,
    pub round_seed: [u8; 16],
    pub tranche_lamports: u64,
    pub max_disbursements: u16,
    pub disbursed_count: u16,
    pub total_disbursed_lamports: u64,
    pub bump: u8,
}

impl RoundVault {
    pub const INIT_SPACE: usize = 8 + 32 + 16 + 8 + 2 + 2 + 8 + 1;
}

#[account]
pub struct DisbursementReceipt {
    pub round_vault: Pubkey,
    pub recipient: Pubkey,
    pub submission_seed: [u8; 16],
    pub snapshot_version: u16,
    pub amount_lamports: u64,
    pub evidence_sha256: [u8; 32],
    pub disbursed_at: i64,
    pub bump: u8,
}

impl DisbursementReceipt {
    pub const INIT_SPACE: usize = 8 + 32 + 32 + 16 + 2 + 8 + 32 + 8 + 1;
}

#[event]
pub struct TrancheSealedEvent {
    pub round_vault: Pubkey,
    pub recipient: Pubkey,
    pub snapshot_version: u16,
    pub amount_lamports: u64,
    pub evidence_sha256: [u8; 32],
}

#[error_code]
pub enum GrantSealError {
    #[msg("Tranche lamports must be greater than zero.")]
    InvalidTrancheAmount,
    #[msg("Maximum disbursement count must be greater than zero.")]
    InvalidMaxDisbursements,
    #[msg("Only the round organizer may execute this instruction.")]
    UnauthorizedOrganizer,
    #[msg("All scheduled tranches for this round have already been disbursed.")]
    RoundCapReached,
    #[msg("Round vault does not hold enough lamports above rent-exempt reserve.")]
    InsufficientVaultFunds,
    #[msg("Arithmetic overflow while updating round totals.")]
    MathOverflow,
}
