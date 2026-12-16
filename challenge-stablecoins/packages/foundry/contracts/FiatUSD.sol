// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title FiatUSD — [Extension] a fiat-backed stablecoin in the style of USDC / USDT
 * @notice Contrast with MyUSD (crypto-backed, anyone can mint by locking ETH):
 *         here ONLY the issuer's minters can create tokens, after receiving real dollars
 *         off-chain. The peg is kept by the promise "1 token = 1 USD redeemable at the issuer",
 *         not by on-chain collateral. The contract therefore contains admin powers that
 *         MyUSD does not have. Each function below maps to a function in the real contracts:
 *
 *  FiatUSD                    | USDC (FiatTokenV2_2)            | USDT (TetherToken)
 *  ---------------------------+---------------------------------+---------------------------
 *  configureMinter / remove   | configureMinter / removeMinter  | (owner only: issue)
 *  mint                       | mint (within minterAllowance)   | issue
 *  burn (redeem)              | burn                            | redeem
 *  blacklist / unBlacklist    | blacklist / unBlacklist         | addBlackList / removeBlackList
 *  destroyBlackFunds          | (none)                          | destroyBlackFunds
 *  pause / unpause            | pause / unpause                 | pause / unpause
 *  publishAttestation         | (off-chain monthly attestation) | (off-chain quarterly report)
 *
 *  Simplification: one owner holds the masterMinter / blacklister / pauser roles,
 *  which USDC splits across separate addresses. No upgradeable proxy.
 */
contract FiatUSD is ERC20, Pausable, Ownable {
    error FiatUSD__NotMinter();
    error FiatUSD__ExceedsMinterAllowance(uint256 allowance, uint256 amount);
    error FiatUSD__Blacklisted(address account);
    error FiatUSD__NotBlacklisted(address account);
    error FiatUSD__InvalidAmount();

    mapping(address => bool) public isMinter;
    mapping(address => uint256) public minterAllowance;
    mapping(address => bool) public isBlacklisted;

    // Latest reserve report published by the issuer (USD, 6 decimals like the token)
    uint256 public reportedReserves;
    string public attestationURI;
    uint256 public attestationTime;

    event MinterConfigured(address indexed minter, uint256 allowance);
    event MinterRemoved(address indexed minter);
    event Mint(address indexed minter, address indexed to, uint256 amount);
    event Burn(address indexed burner, uint256 amount);
    event Blacklisted(address indexed account);
    event UnBlacklisted(address indexed account);
    event DestroyedBlackFunds(address indexed account, uint256 amount);
    event AttestationPublished(uint256 reserves, uint256 supply, string uri);

    constructor() ERC20("Fiat USD (demo)", "fUSD") Ownable(msg.sender) {}

    /// @notice Same as USDC/USDT: 6 decimals
    function decimals() public pure override returns (uint8) {
        return 6;
    }

    // ---------------------------------------------------------------- minters

    function configureMinter(address minter, uint256 allowance) external onlyOwner {
        isMinter[minter] = true;
        minterAllowance[minter] = allowance;
        emit MinterConfigured(minter, allowance);
    }

    function removeMinter(address minter) external onlyOwner {
        isMinter[minter] = false;
        minterAllowance[minter] = 0;
        emit MinterRemoved(minter);
    }

    /// @notice Called after the issuer received `amount` dollars from a customer off-chain
    function mint(address to, uint256 amount) external whenNotPaused {
        if (!isMinter[msg.sender]) revert FiatUSD__NotMinter();
        if (amount == 0) revert FiatUSD__InvalidAmount();
        if (isBlacklisted[msg.sender]) revert FiatUSD__Blacklisted(msg.sender);
        if (isBlacklisted[to]) revert FiatUSD__Blacklisted(to);
        uint256 allowance = minterAllowance[msg.sender];
        if (amount > allowance) revert FiatUSD__ExceedsMinterAllowance(allowance, amount);

        minterAllowance[msg.sender] = allowance - amount;
        _mint(to, amount);
        emit Mint(msg.sender, to, amount);
    }

    /// @notice Redemption: the customer sends tokens to the minter, the minter burns them
    ///         and wires dollars back off-chain. Supply goes DOWN.
    function burn(uint256 amount) external whenNotPaused {
        if (!isMinter[msg.sender]) revert FiatUSD__NotMinter();
        if (amount == 0) revert FiatUSD__InvalidAmount();
        if (isBlacklisted[msg.sender]) revert FiatUSD__Blacklisted(msg.sender);
        _burn(msg.sender, amount);
        emit Burn(msg.sender, amount);
    }

    // ------------------------------------------------------------- blacklist

    function blacklist(address account) external onlyOwner {
        isBlacklisted[account] = true;
        emit Blacklisted(account);
    }

    function unBlacklist(address account) external onlyOwner {
        isBlacklisted[account] = false;
        emit UnBlacklisted(account);
    }

    /// @notice USDT-style: wipe the balance of a blacklisted address (supply goes down)
    function destroyBlackFunds(address account) external onlyOwner {
        if (!isBlacklisted[account]) revert FiatUSD__NotBlacklisted(account);
        uint256 amount = balanceOf(account);
        _burn(account, amount);
        emit DestroyedBlackFunds(account, amount);
    }

    // ----------------------------------------------------------------- pause

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    // ----------------------------------------------------------- attestation

    /// @notice On-chain record of the latest off-chain reserve report.
    ///         The chain cannot verify the bank balance: this is the trust assumption.
    function publishAttestation(uint256 reservesUsd, string calldata uri) external onlyOwner {
        reportedReserves = reservesUsd;
        attestationURI = uri;
        attestationTime = block.timestamp;
        emit AttestationPublished(reservesUsd, totalSupply(), uri);
    }

    function isFullyBacked() external view returns (bool) {
        return reportedReserves >= totalSupply();
    }

    // -------------------------------------------------------------- transfers

    /// @dev Every transfer/mint/burn goes through here. Paused => nothing moves.
    ///      Blacklisted sender/recipient => transfer blocked (the owner can still burn them).
    function _update(address from, address to, uint256 value) internal override {
        bool isAdminBurn = to == address(0) && msg.sender == owner();
        if (!isAdminBurn) {
            _requireNotPaused();
            if (from != address(0) && isBlacklisted[from]) revert FiatUSD__Blacklisted(from);
            if (to != address(0) && isBlacklisted[to]) revert FiatUSD__Blacklisted(to);
        }
        super._update(from, to, value);
    }

    function approve(address spender, uint256 value) public override whenNotPaused returns (bool) {
        if (isBlacklisted[msg.sender]) revert FiatUSD__Blacklisted(msg.sender);
        if (isBlacklisted[spender]) revert FiatUSD__Blacklisted(spender);
        return super.approve(spender, value);
    }
}
